import cv2
import os
import json
import fitz  # PyMuPDF
import numpy as np
from pymongo import MongoClient
from dotenv import load_dotenv
import qr_decoder # Import our new utility

# Load environment variables
load_dotenv()

MONGO_URI = os.getenv("MONGO_URI") or "mongodb://127.0.0.1:27017/certificate-verifier"
INPUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../input"))

print(f"Connecting to MongoDB at {MONGO_URI}")
print(f"Looking for certificates in {INPUT_DIR}")

# Connect to MongoDB
try:
    client = MongoClient(MONGO_URI)
    db = client.get_database()
    collection = db.certificates
    print("Connected to MongoDB")
    # Note: Cleared for fresh import as per previous script logic
    deleted = collection.delete_many({}) 
    print(f"Cleared {deleted.deleted_count} existing records for fresh import.")
except Exception as e:
    print(f"Error connecting to MongoDB: {e}")
    exit(1)

def detect_certificate_type(qr_data_str):
    """
    Identifies the certificate type based on QR content.
    """
    # Coursera check (verification URL)
    if "coursera.org/verify" in qr_data_str:
        return "COURSERA"
    
    # Infosys check (Verifiable Credential / JSON-LD)
    try:
        data = json.loads(qr_data_str)
        if isinstance(data, dict):
            if "@context" in data or "credentialSubject" in data or "proof" in data:
                return "INFOSYS"
    except json.JSONDecodeError:
        pass
    
    return "UNKNOWN"

def parse_certificate_data(qr_data_str, cert_type):
    """
    Parses fields based on detected type.
    """
    parsed = {
        "type": cert_type,
        "name": "Unknown",
        "courseName": "Unknown",
        "date": "Unknown",
        "verificationData": {}
    }

    if cert_type == "INFOSYS":
        try:
            raw_json = json.loads(qr_data_str)
            parsed["verificationData"] = {
                "rawVcJson": raw_json,
                "jws": raw_json.get("proof", {}).get("jws")
            }
            
            # Extract fields from credentialSubject
            subj = raw_json.get("credentialSubject", {})
            if isinstance(subj, list) and len(subj) > 0:
                subj = subj[0]
            
            if isinstance(subj, dict):
                parsed["name"] = subj.get("issuedTo") or subj.get("name") or "Unknown"
                parsed["courseName"] = subj.get("courseName") or "Unknown"
                parsed["date"] = subj.get("completedOn") or "Unknown"
            
        except Exception as e:
            print(f"Error parsing INFOSYS data: {e}")
            parsed["verificationData"] = {"raw": qr_data_str}

    elif cert_type == "COURSERA":
        parsed["verificationData"] = {"verifyUrl": qr_data_str}
        # Coursera QRs often only contain the URL. 
        # For now, we set fields as unknown or extract from URL/filename if possible.
        # Future: Web scraping or OCR could fill these.
        pass

    else:
        # Generic handling
        try:
            generic_json = json.loads(qr_data_str)
            parsed["name"] = generic_json.get("name") or generic_json.get("recipient") or "Unknown"
            parsed["courseName"] = generic_json.get("course") or "Unknown"
            parsed["verificationData"] = {"rawJson": generic_json}
        except:
             parsed["verificationData"] = {"raw": qr_data_str}

    return parsed

def process_certificates():
    if not os.path.exists(INPUT_DIR):
        print(f"Input directory not found: {INPUT_DIR}")
        return

    files = [f for f in os.listdir(INPUT_DIR) if f.lower().endswith(('.png', '.jpg', '.jpeg', '.pdf'))]
    processed_count = 0
    
    if not files:
        print("No image or PDF files found in input directory.")
        return

    for file in files:
        file_path = os.path.join(INPUT_DIR, file)
        print(f"Processing {file}...")

        images = []
        
        # Load images from PDF or Image file
        if file.lower().endswith('.pdf'):
            try:
                doc = fitz.open(file_path)
                for page_num in range(len(doc)):
                    page = doc.load_page(page_num)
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

        for i, img in enumerate(images):
            # Use our enhanced QR decoder
            qr_results = qr_decoder.decode_qr_from_image(img)
            
            if not qr_results:
                print(f"No QR code found in {file} (page {i+1})")
                continue
                
            for qr in qr_results:
                raw_data = qr["data"]
                cert_type = detect_certificate_type(raw_data)
                parsed_info = parse_certificate_data(raw_data, cert_type)
                
                # Fallback for courseName from filename if still unknown
                if parsed_info["courseName"] == "Unknown":
                     parsed_info["courseName"] = os.path.splitext(file)[0]
                
                cert_entry = {
                    "name": parsed_info["name"],
                    "date": parsed_info["date"],
                    "courseName": parsed_info["courseName"],
                    "type": parsed_info["type"],
                    "verificationData": parsed_info["verificationData"],
                    "originalFile": file,
                    "decodeMethod": qr["method"]
                }
                
                # Use JWS or VerifyUrl as unique key if possible
                jws = parsed_info["verificationData"].get("jws")
                verify_url = parsed_info["verificationData"].get("verifyUrl")
                record_id = jws or verify_url or raw_data
                
                # Check for existing
                existing = collection.find_one({"jws": jws}) if jws else collection.find_one({"verificationData.verifyUrl": verify_url}) if verify_url else None
                
                if existing:
                    print(f"Certificate already exists for record.")
                else:
                    try:
                        collection.insert_one(cert_entry)
                        print(f"Saved {cert_type} certificate for: {cert_entry['name']} - {cert_entry['courseName']}")
                        processed_count += 1
                    except Exception as e:
                        print(f"Error saving to MongoDB: {e}")

    print(f"Finished processing. New certificates saved: {processed_count}")

if __name__ == "__main__":
    process_certificates()
