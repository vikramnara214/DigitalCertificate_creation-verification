"""
Quick script to decode QR from original cert and print the raw data format.
"""
import sys
import os
import json
import fitz
import numpy as np
import cv2

sys.path.insert(0, os.path.dirname(__file__))
import qr_decoder

PDF_PATH = r"C:\Users\Nara Vikram\Downloads\my_imporant\certs\HTML.pdf"

def inspect_cert(path):
    doc = fitz.open(path)
    for page_num in range(min(3, len(doc))):
        page = doc.load_page(page_num)
        full_text = page.get_text()
        print(f"\n=== PAGE {page_num+1} TEXT ===")
        print(full_text[:800])

        pix = page.get_pixmap(dpi=300)
        img_data = pix.tobytes("png")
        nparr = np.frombuffer(img_data, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)

        results = qr_decoder.decode_qr_from_image(img)
        if results:
            for r in results:
                print(f"\n=== QR DATA (method: {r['method']}) ===")
                raw = r['data']
                # Try pretty printing if JSON
                try:
                    parsed = json.loads(raw)
                    print(json.dumps(parsed, indent=2))
                except:
                    print(raw[:1000])
        else:
            print("No QR found on this page.")

if __name__ == "__main__":
    inspect_cert(PDF_PATH)
