import fitz
import cv2
import numpy as np
import json
import os
import sys

# Try to import pyzbar, but handle the case where DLLs are missing
USE_PYZBAR = False
try:
    from pyzbar.pyzbar import decode
    USE_PYZBAR = True
except Exception as e:
    print(f"Warning: pyzbar not available ({e}). Falling back to cv2.")

pdf_path = r"c:\Users\Nara Vikram\OneDrive\Documents\24B11AI290\Projects_capstone\MERN\backend\output\HTML\vikram nara.pdf"

if not os.path.exists(pdf_path):
    print(f"Error: File not found at {pdf_path}")
    exit(1)

def extract_with_cv2(img):
    qcd = cv2.QRCodeDetector()
    retval, decoded_info, points, straight_qrcode = qcd.detectAndDecodeMulti(img)
    if retval:
        return decoded_info
    return []

def preprocess_image(img):
    gray = cv2.cvtColor(img, cv2.COLOR_BGR2GRAY)
    _, thresh = cv2.threshold(gray, 128, 255, cv2.THRESH_BINARY)
    return gray, thresh

try:
    doc = fitz.open(pdf_path)
    found = False
    

    output_file = "qr_output.txt"
    with open(output_file, "w", encoding="utf-8") as f:
        # Write to both stdout and file
        def print_both(text):
            print(text)
            f.write(text + "\n")

        print_both(f"| {'Name':<30} | {'Date':<20} | {'JWS':<50} |")
        print_both(f"|{'-'*32}|{'-'*22}|{'-'*52}|")

        for page_num in range(len(doc)):
            page = doc.load_page(page_num)
            
            # High resolution
            pix = page.get_pixmap(dpi=400)
            img_data = pix.tobytes("png")
            nparr = np.frombuffer(img_data, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
            
            decoded_data_list = []

            # Strategy 1: pyzbar
            if USE_PYZBAR:
                try:
                    decoded_objects = decode(img)
                    if not decoded_objects:
                        gray, thresh = preprocess_image(img)
                        decoded_objects = decode(gray)
                        if not decoded_objects:
                            decoded_objects = decode(thresh)
                    
                    for obj in decoded_objects:
                        decoded_data_list.append(obj.data.decode('utf-8'))
                except Exception as e:
                    print(f"Error using pyzbar: {e}")
                    USE_PYZBAR = False # Disable for future pages

            # Strategy 2: cv2 (if pyzbar disabled or found nothing)
            if not decoded_data_list:
                decoded_data_list = extract_with_cv2(img)
                if not decoded_data_list:
                    gray, thresh = preprocess_image(img)
                    decoded_data_list = extract_with_cv2(gray)
                    if not decoded_data_list:
                        decoded_data_list = extract_with_cv2(thresh)

            if decoded_data_list:
                found = True
                for data in decoded_data_list:
                    if not data: continue
                    try:
                        # Handle case where data might be a list or dict depending on decoder
                        if isinstance(data, str):
                            try:
                                parsed = json.loads(data)
                            except json.JSONDecodeError:
                                 print_both(f"| {'Raw Data (Not JSON)':<30} | {'N/A':<20} | {data[:50]:<50} |")
                                 continue
                        else:
                            parsed = data

                        # Extract Name
                        name = parsed.get('name') or parsed.get('recipientName')
                        if not name and 'credentialSubject' in parsed:
                            subj = parsed['credentialSubject']
                            if isinstance(subj, dict):
                                name = subj.get('name') or subj.get('issuedTo')
                            elif isinstance(subj, list) and len(subj) > 0:
                                if isinstance(subj[0], dict):
                                    name = subj[0].get('name') or subj[0].get('issuedTo')
                        
                        if not name: name = "Unknown"

                        # Extract Date
                        date = parsed.get('issuanceDate') or parsed.get('date')
                        if not date and 'credentialSubject' in parsed:
                             subj = parsed['credentialSubject']
                             if isinstance(subj, dict):
                                 date = subj.get('issuanceDate')
                             elif isinstance(subj, list) and len(subj) > 0:
                                if isinstance(subj[0], dict):
                                     date = subj[0].get('issuanceDate')

                        if not date: date = "Unknown"


                        # Extract JWS/ID
                        jws = parsed.get('jws') or parsed.get('id')
                        if not jws:
                             jws = data # Fallback to raw data
                        
                        print_both(f"| {name:<30} | {date:<20} | {jws:<50} |")
                        
                    except Exception as e:
                         print_both(f"Error parsing data: {e}")
                
        if not found:
            print_both("No QR code found.")

except Exception as e:
    print(f"An error occurred: {e}")

