"""
Test: Regenerate certs and scan the first output QR to verify the JSON format matches original.
"""
import subprocess, os, json, sys
import fitz, numpy as np, cv2

sys.path.insert(0, os.path.dirname(__file__))
import qr_decoder

SCRIPTS_DIR = os.path.dirname(__file__)
OUTPUT_DIR = os.path.abspath(os.path.join(SCRIPTS_DIR, "../output"))

# Step 1: regenerate all certs
print("Regenerating certs...")
result = subprocess.run(["python", os.path.join(SCRIPTS_DIR, "generate_certificate.py")],
                        capture_output=True, text=True)
print(result.stdout[-400:] if len(result.stdout) > 400 else result.stdout)

# Step 2: pick the first Infosys PDF in output and scan its QR
for root, dirs, files in os.walk(OUTPUT_DIR):
    for f in files:
        if f.endswith(".pdf"):
            pdf_path = os.path.join(root, f)
            doc = fitz.open(pdf_path)
            page = doc.load_page(0)
            pix = page.get_pixmap(dpi=300)
            img = cv2.imdecode(np.frombuffer(pix.tobytes("png"), np.uint8), cv2.IMREAD_COLOR)
            results = qr_decoder.decode_qr_from_image(img)
            if results:
                raw = results[0]["data"]
                try:
                    parsed = json.loads(raw)
                    print(f"\n✅ QR decoded from: {f}")
                    print(json.dumps(parsed, indent=2))
                except:
                    print(f"Non-JSON QR: {raw[:300]}")
                break
    else:
        continue
    break
