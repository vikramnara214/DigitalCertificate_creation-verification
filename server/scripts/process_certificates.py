import cv2
import os
import json
import fitz  # PyMuPDF
import numpy as np
import sys
import argparse
from pymongo import MongoClient
from dotenv import load_dotenv
import qr_decoder 

# Load environment variables
load_dotenv()

MONGO_URI = os.getenv("MONGO_URI") or "mongodb://127.0.0.1:27017/certificate-verifier"
DEFAULT_INPUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../input"))

# Centralized subject mapping to ensure consistency
SUBJECT_MAPPING = {
    # Specific multi-word patterns FIRST (before single-word to avoid false matches)
    'node js': 'NodeJS', 'node.js': 'NodeJS', 'nodejs': 'NodeJS', 'node': 'NodeJS',
    'react': 'ReactJs',
    'express': 'Express',
    'html': 'HTML', 'css': 'CSS',
    'python': 'Python',
    'typescript': 'TypeScript',
    'data structures': 'Data Structures',
    'adsa': 'ADSA',
    'algorithms': 'Algorithms',
    'machine learning': 'Machine Learning',
    'deep learning': 'Deep Learning',
    'artificial intelligence': 'Artificial Intelligence',
    'data mining': 'Data Mining',
    'data science': 'Data Science',
    'data analytics': 'Data Analytics',
    # 'js' and 'javascript' LAST — after all node.js patterns checked
    'javascript': 'Javascript', 'js': 'Javascript',
}

import re

def is_name_match(registry_name, target_text, strict=False):
    if not registry_name or not target_text:
        return False
        
    r_name = registry_name.lower().strip()
    t_text = target_text.lower().strip()
    
    if r_name == t_text:
        return True
        
    r_parts = r_name.split()
    
    # If target_text is very long, it's likely a full document text
    if len(t_text) > 200:
        # Use regex to find the name as a whole phrase (bounded by non-word chars)
        # This prevents matching "Sai" inside "Sainath"
        pattern = r'\b' + re.escape(r_name) + r'\b'
        if re.search(pattern, t_text):
            return True
        
        if len(r_parts) == 2:
            reversed_name = f"{r_parts[1]} {r_parts[0]}"
            pattern_rev = r'\b' + re.escape(reversed_name) + r'\b'
            if re.search(pattern_rev, t_text):
                return True
        return False

    t_parts = t_text.split()
    
    # 1. Check for reversed name (First Last vs Last First)
    if len(r_parts) == 2 and len(t_parts) == 2:
        if r_parts[0] == t_parts[1] and r_parts[1] == t_parts[0]:
            return True
            
    # 2. Check for initials (e.g., G SAI CHARAN vs Guntupalli Sai Charan)
    matched_words = 0
    for r_word in r_parts:
        if len(r_word) > 1:
            if r_word in t_parts:
                matched_words += 1
        else: # Single letter initial
            if any(t_word.startswith(r_word) for t_word in t_parts):
                matched_words += 1
                
    # Strict matching: require most words to match
    threshold = 0.8 * len(r_parts)
    if matched_words >= threshold or (len(t_parts) > 0 and matched_words >= len(t_parts)):
        return True
        
    return False

def process_certificates(input_dir=None, target_files=None, student_roll=None, clear_db=False):
    if input_dir is None:
        input_dir = DEFAULT_INPUT_DIR
        
    print(f"Connecting to MongoDB at {MONGO_URI}")
    print(f"Looking for certificates in {input_dir}")

    # Connect to MongoDB
    try:
        client = MongoClient(MONGO_URI)
        db = client.get_database()
        collection = db.certificates
        print("Connected to MongoDB")
        
        if clear_db:
            deleted = collection.delete_many({}) 
            print(f"Cleared {deleted.deleted_count} existing records for fresh import.")
    except Exception as e:
        print(f"Error connecting to MongoDB: {e}")
        return

    if not os.path.exists(input_dir):
        print(f"Input directory not found: {input_dir}")
        return

    if target_files:
        files = target_files
    else:
        files = [f for f in os.listdir(input_dir) if f.lower().endswith(('.png', '.jpg', '.jpeg', '.pdf'))]
    
    processed_count = 0
    
    if not files:
        print("No files to process.")
        return
    
    # Get all student names for matching
    all_students = list(db.students.find({}, {"name": 1, "_id": 1}))

    for file in files:
        file_path = os.path.join(input_dir, file) if not os.path.isabs(file) else file
        if not os.path.exists(file_path):
            print(f"File not found: {file_path}")
            continue
            
        print(f"Processing {file}...")

        images = []
        
        full_text = ""
        # Load images from PDF or Image file
        if file.lower().endswith('.pdf'):
            try:
                doc = fitz.open(file_path)
                # Limit to first few pages for speed - certificates are usually pg 1 or 2
                max_pages = min(3, len(doc))
                for page_num in range(max_pages):
                    page = doc.load_page(page_num)
                    full_text += page.get_text()
                    pix = page.get_pixmap(dpi=300)
                    img_data = pix.tobytes("png")
                    nparr = np.frombuffer(img_data, np.uint8)
                    img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
                    images.append(img)
            except Exception as e:
                print(f"Error reading PDF {file}: {e}")
                continue
        else:
            try:
                img = cv2.imread(file_path)
                if img is not None:
                    images.append(img)
            except Exception as e:
                print(f"Error reading image {file}: {e}")
                continue

        if not images:
            print(f"No processable images found for {file}")
            continue

        # Get all student names for matching
        all_students = list(db.students.find({}, {"name": 1, "_id": 1}))

        for i, img in enumerate(images):
            qr_results = qr_decoder.decode_qr_from_image(img)
            
            if not qr_results:
                print(f"No QR code found in {file} (page {i+1})")
                # Fallback: check if it's a Coursera cert by looking for verify URL in text
                if full_text and "coursera.org/verify" in full_text.lower():
                    import re
                    url_m = re.search(r'(https?://(?:www\.)?coursera\.org/verify/[A-Z0-9]+)', full_text, re.IGNORECASE)
                    verify_url = url_m.group(1) if url_m else ""
                    cert_id_m = re.search(r'coursera\.org/verify/([A-Z0-9]+)', full_text, re.IGNORECASE)
                    cert_id = cert_id_m.group(1) if cert_id_m else ""
                    
                    if not verify_url:
                        verify_url = f"https://www.coursera.org/verify/{cert_id}"
                    
                    # Use text extraction to get name / course / date
                    text_data = parse_coursera_from_text(full_text)
                    parsed_info = {
                        "type": "COURSERA",
                        "name": text_data["name"],
                        "courseName": text_data["courseName"],
                        "date": text_data["date"],
                        "verificationData": {
                            "verifyUrl": verify_url,
                            "certId": cert_id
                        }
                    }
                    raw_data = verify_url  # Use verify URL as the unique identifier
                    cert_type = "COURSERA"
                    print(f"Detected Coursera via text (no QR). Cert ID: {cert_id}, Name: {text_data['name']}")
                    
                    # Run student linkage
                    student_id = None
                    recipient_name = parsed_info["name"]
                    if recipient_name and recipient_name != "Unknown":
                        for s in all_students:
                            if is_name_match(s["name"], recipient_name):
                                student_id = s["_id"]
                                parsed_info["name"] = s["name"]
                                print(f"Linked via Smart Name Match: {s['name']}")
                                break
                    
                    # Course name normalization
                    course_name = parsed_info["courseName"]
                    for keyword, target in SUBJECT_MAPPING.items():
                        if keyword in course_name.lower():
                            parsed_info["courseName"] = target
                            break
                    
                    from datetime import datetime
                    cert_entry = {
                        "name": parsed_info["name"],
                        "student": student_id,
                        "date": parsed_info["date"],
                        "courseName": parsed_info["courseName"],
                        "type": "COURSERA",
                        "verificationData": parsed_info["verificationData"],
                        "jws": None,
                        "rawQrData": verify_url,
                        "originalFile": os.path.basename(file),
                        "decodeMethod": "text-extraction",
                        "status": "UNREAD",
                        "createdAt": datetime.utcnow()
                    }
                    
                    # Duplicate check by verify URL
                    existing = None
                    if cert_id:
                        existing = collection.find_one({"verificationData.certId": cert_id})
                    if not existing:
                        existing = collection.find_one({"rawQrData": verify_url})
                    
                    if existing:
                        collection.update_one({"_id": existing["_id"]}, {"$set": cert_entry})
                        print(f"Updated Coursera cert: {cert_entry['name']} - {cert_entry['courseName']}")
                    else:
                        collection.insert_one(cert_entry)
                        print(f"Saved Coursera cert: {cert_entry['name']} - {cert_entry['courseName']}")
                    processed_count += 1
                    continue
                continue
                
            for qr in qr_results:
                raw_data = qr["data"]
                cert_type = detect_certificate_type(raw_data)
                parsed_info = parse_certificate_data(raw_data, cert_type)
                
                # For Coursera, supplement with PDF text extraction for name/course/date
                if cert_type == "COURSERA" and full_text:
                    text_data = parse_coursera_from_text(full_text)
                    if text_data["name"] != "Unknown":
                        parsed_info["name"] = text_data["name"]
                    if text_data["courseName"] != "Unknown":
                        parsed_info["courseName"] = text_data["courseName"]
                    if text_data["date"] != "Unknown":
                        parsed_info["date"] = text_data["date"]
                    if text_data["certId"]:
                        parsed_info["verificationData"]["certId"] = text_data["certId"]
                    print(f"Coursera: extracted name='{parsed_info['name']}', course='{parsed_info['courseName']}', date='{parsed_info['date']}'")
                
                # Validation: Match against student roll if provided
                # In Coursera, we might not have the roll in the QR.
                # In Infosys, it's usually the name.
                # For now, we mainly extract and store. 
                
                if parsed_info["courseName"] == "Unknown":
                     parsed_info["courseName"] = os.path.splitext(os.path.basename(file))[0]
                
                # Automated Student Linkage
                student_id = None
                recipient_name = parsed_info["name"]
                # 1. Try QR extracted name
                if recipient_name and recipient_name != "Unknown":
                    # Smart match against all students
                    for s in all_students:
                        if is_name_match(s["name"], recipient_name):
                            student_id = s["_id"]
                            parsed_info["name"] = s["name"] # Normalize to registry name
                            print(f"Linked via Smart Name Match: {s['name']}")
                            break
                
                # 2. Try PDF Text fallback with priority
                if not student_id and full_text:
                    # HEURISTIC: Find the part of the text following "awarded to" or "presented to"
                    # Certificates usually say: "This certificate is awarded to [Name]"
                    lower_text = full_text.lower()
                    recipient_hints = ["awarded to", "presented to", "this certificate is for", "certifies that", "completion of"]
                    
                    found_hints = False
                    for hint in recipient_hints:
                        if hint in lower_text:
                            start_idx = lower_text.find(hint) + len(hint)
                            context_text = full_text[start_idx:start_idx+100] # Take next 100 chars
                            
                            for s in all_students:
                                if is_name_match(s["name"], context_text):
                                    student_id = s["_id"]
                                    parsed_info["name"] = s["name"]
                                    print(f"Linked via PDF Hint Context Match ('{hint}'): {s['name']}")
                                    found_hints = True
                                    break
                        if found_hints: break
                    
                    if not student_id:
                        # Final fallback: Smart match against all text, but excluding proctor context if possible
                        # We iterate reverse to potentially avoid early false matches if the registry is ordered
                        for s in reversed(all_students):
                            # Skip names that are likely proctors/authorized in the text
                            s_name = s["name"].lower()
                            proctor_patterns = [f"proctor: {s_name}", f"authorized by: {s_name}", f"signatory: {s_name}"]
                            if any(p in lower_text for p in proctor_patterns):
                                continue
                                
                            if is_name_match(s["name"], full_text):
                                student_id = s["_id"]
                                parsed_info["name"] = s["name"]
                                print(f"Linked via PDF Text Smart Match: {s['name']}")
                                break

                # Course Name Normalization to match UI SUBJECTS
                # Only search in course_name and file hint — NOT full_text
                # (full_text can contain 'js' from unrelated text and cause false matches)
                course_name = parsed_info["courseName"]
                file_clue = os.path.splitext(os.path.basename(file))[0]
                search_pool = (course_name + " " + file_clue).lower()
                
                # Try to map based on keywords
                for keyword, target in SUBJECT_MAPPING.items():
                    if keyword in search_pool:
                        parsed_info["courseName"] = target
                        break

                from datetime import datetime
                cert_entry = {
                    "name": parsed_info["name"],
                    "student": student_id,
                    "date": parsed_info["date"],
                    "courseName": parsed_info["courseName"],
                    "type": parsed_info["type"],
                    "verificationData": parsed_info["verificationData"],
                    "jws": parsed_info["verificationData"].get("jws"),
                    "rawQrData": raw_data,
                    "originalFile": os.path.basename(file),
                    "decodeMethod": qr["method"],
                    "status": "UNREAD",
                    "createdAt": datetime.utcnow()
                }

                jws_key = cert_entry["jws"]
                verify_url = parsed_info["verificationData"].get("verifyUrl")
                
                # Multi-criteria duplicate check
                existing = None
                if raw_data:
                    existing = collection.find_one({"rawQrData": raw_data})
                
                if not existing and jws_key:
                    existing = collection.find_one({"jws": jws_key})
                
                if not existing and verify_url:
                    existing = collection.find_one({"verificationData.verifyUrl": verify_url})
                
                if existing:
                    print(f"Certificate already exists. Updating filename for current batch.")
                    try:
                        collection.update_one(
                            {"_id": existing["_id"]},
                            {"$set": {
                                "originalFile": os.path.basename(file),
                                "createdAt": datetime.utcnow(),
                                "rawQrData": raw_data,
                                "status": "UNREAD" # Bring back to live feed
                            }}
                        )
                        processed_count += 1
                    except Exception as e:
                        print(f"Error updating existing record: {e}")
                else:
                    try:
                        collection.insert_one(cert_entry)
                        print(f"Saved {cert_type} certificate for: {cert_entry['name']} - {cert_entry['courseName']}")
                        processed_count += 1
                    except Exception as e:
                        print(f"Error saving to MongoDB: {e}")

    print(f"Finished processing. New certificates saved: {processed_count}")


def parse_coursera_from_text(full_text):
    """Extract name, course and date from Coursera PDF text layer."""
    import re
    
    result = {"name": "Unknown", "courseName": "Unknown", "date": "Unknown", "certId": ""}
    
    if not full_text:
        return result
    
    # Clean up spacing artifacts like 'J an 27,  2026' -> 'Jan 27, 2026'
    clean_text = re.sub(r'(?<=[A-Za-z]) (?=[a-z])', '', full_text)  # fix split words
    clean_text = re.sub(r'\s+', ' ', clean_text).strip()
    
    lines = [l.strip() for l in full_text.strip().splitlines() if l.strip()]
    
    # 1. Extract date (appears first in Coursera certs)
    date_pattern = r'([A-Z][a-z]{0,2}\s*[a-z]{0,2}\s+\d{1,2}[,\s]+\d{4})'
    for line in lines:
        m = re.search(date_pattern, line)
        if m:
            raw_date = m.group(1)
            # Normalise spacing inside joined letters: 'J an' -> 'Jan'
            raw_date = re.sub(r'(?<=[A-Z])\s(?=[a-z]{2})', '', raw_date)
            raw_date = re.sub(r'\s+', ' ', raw_date).strip().rstrip(',')
            result["date"] = raw_date
            break
    
    # 2. Extract verify URL / cert ID
    url_match = re.search(r'coursera\.org/verify/([A-Z0-9]+)', full_text, re.IGNORECASE)
    if url_match:
        result["certId"] = url_match.group(1)
    
    # 3. Name and course are in text blocks — heuristic:
    # Block 0 = date, Block 1 = name, Block 2 = course, rest = boilerplate
    # We'll skip date-like and URL-like lines and grab the first proper text line as name,
    # and the longest line before the boilerplate as the course.
    skip_patterns = [
        r'coursera',
        r'verify',
        r'degree',
        r'professional',
        r'programs',
        r'institutions',
        r'credential',
        r'\d{4}',         # any year → catches date lines like 'J an 27,  2026'
        r'\d{1,2}\s*,',   # day + comma → extra guard for date lines
    ]
    
    candidates = []
    for line in lines:
        if any(re.search(p, line, re.IGNORECASE) for p in skip_patterns):
            continue
        if len(line) < 3:
            continue
        candidates.append(line)
    
    if len(candidates) >= 1:
        result["name"] = candidates[0]  # First non-boilerplate line is usually the name
    if len(candidates) >= 2:
        result["courseName"] = candidates[1]  # Second is the course title
    
    return result

def detect_certificate_type(qr_data_str):
    if "coursera.org/verify" in qr_data_str:
        return "COURSERA"
    
    # Check if it's a raw JWS string (usually starts with 'eyJ' which is '{"' in base64)
    if qr_data_str.startswith("eyJ") and "." in qr_data_str:
        return "INFOSYS"

    try:
        data = json.loads(qr_data_str)
        if isinstance(data, dict):
            # Match our generated VC JSON format (onwingspan context) or generic VC formats
            contexts = data.get("@context", [])
            if isinstance(contexts, list):
                for ctx in contexts:
                    if "onwingspan" in str(ctx) or "w3.org/2018/credentials" in str(ctx):
                        return "INFOSYS"
            if "credentialSubject" in data or "proof" in data or "jws" in data:
                return "INFOSYS"
    except json.JSONDecodeError:
        pass
    return "UNKNOWN"

def parse_certificate_data(qr_data_str, cert_type):
    parsed = {
        "type": cert_type,
        "name": "Unknown",
        "courseName": "Unknown",
        "date": "Unknown",
        "verificationData": {}
    }
    if cert_type == "INFOSYS":
        try:
            # Check if it's already a JSON object or if it's a raw JWS string
            if qr_data_str.startswith("eyJ") and "." in qr_data_str:
                # It's a raw JWS string
                parsed["verificationData"] = {
                    "rawJws": qr_data_str,
                    "jws": qr_data_str
                }
            else:
                raw_json = json.loads(qr_data_str)
                
                # Robust JWS extraction from proof field
                jws_val = None
                proof = raw_json.get("proof")
                if isinstance(proof, dict):
                    jws_val = proof.get("jws")
                elif isinstance(proof, list) and len(proof) > 0:
                    if isinstance(proof[0], dict):
                        jws_val = proof[0].get("jws")
                
                if not jws_val:
                    jws_val = raw_json.get("jws")

                parsed["verificationData"] = {
                    "rawVcJson": raw_json,
                    "jws": jws_val
                }
                
                subj = raw_json.get("credentialSubject", {})
                if isinstance(subj, list) and len(subj) > 0:
                    subj = subj[0]
                if isinstance(subj, dict):
                    # Support both our generated format (issuedTo + course)
                    # and original Infosys format (issuedTo + courseName)
                    parsed["name"] = subj.get("issuedTo") or subj.get("name") or "Unknown"
                    parsed["courseName"] = (
                        subj.get("courseName")        # original Infosys field
                        or subj.get("course")         # our generated field
                        or "Unknown"
                    )
                    # Support both ISO date (completedOn) and raw date string
                    raw_date = subj.get("completedOn") or subj.get("date") or "Unknown"
                    # Trim ISO datetime to just date portion if full ISO string provided
                    if raw_date and "T" in str(raw_date):
                        raw_date = str(raw_date).split("T")[0]
                    parsed["date"] = raw_date
        except Exception as e:
            print(f"Error parsing INFOSYS data: {e}")
            parsed["verificationData"] = {"raw": qr_data_str}
    elif cert_type == "COURSERA":
        # Extract cert ID and verify URL from the QR data (which is the verify URL)
        import re
        cert_id_match = re.search(r'coursera\.org/verify/([A-Z0-9]+)', qr_data_str, re.IGNORECASE)
        cert_id = cert_id_match.group(1) if cert_id_match else ""
        verify_url = f"https://www.coursera.org/verify/{cert_id}" if cert_id else qr_data_str
        parsed["verificationData"] = {"verifyUrl": verify_url, "certId": cert_id}
    else:
        try:
            generic_json = json.loads(qr_data_str)
            parsed["name"] = generic_json.get("name") or generic_json.get("recipient") or "Unknown"
            parsed["courseName"] = generic_json.get("course") or "Unknown"
            parsed["verificationData"] = {"rawJson": generic_json}
        except:
             parsed["verificationData"] = {"raw": qr_data_str}
    return parsed

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Process certificates and extract QR data.")
    parser.add_argument("--dir", type=str, help="Input directory")
    parser.add_argument("--files", nargs="+", help="Specific files to process")
    parser.add_argument("--roll", type=str, help="Student roll number for verification")
    parser.add_argument("--clear", action="store_true", help="Clear database before processing")
    
    args = parser.parse_args()
    
    process_certificates(
        input_dir=args.dir,
        target_files=args.files,
        student_roll=args.roll,
        clear_db=args.clear
    )
