import os
import json
import qrcode
from pymongo import MongoClient
from reportlab.pdfgen import canvas
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.units import mm
from dotenv import load_dotenv

# Load env vars
load_dotenv()

MONGO_URI = os.getenv("MONGO_URI") or "mongodb://127.0.0.1:27017/certificate-verifier"
OUTPUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../output"))

try:
    client = MongoClient(MONGO_URI)
    db = client.get_database()
    collection = db.certificates
except Exception as e:
    print(f"Error connecting to MongoDB: {e}")
    exit(1)

def generate_certificate(course_name=None, student_name=None):
    if not os.path.exists(OUTPUT_DIR):
        os.makedirs(OUTPUT_DIR)

    query = {}
    if course_name:
        query["courseName"] = {"$regex": course_name, "$options": "i"}
    if student_name:
        query["name"] = {"$regex": student_name, "$options": "i"}

    certificates = list(collection.find(query))
    
    if not certificates:
        print("No certificates found matching criteria.")
        return

    print(f"Found {len(certificates)} certificates. Generating PDFs...")

    for cert in certificates:
        name = cert.get("name", "Unknown")
        course = cert.get("courseName", "Unknown")
        date = cert.get("date", "Unknown")
        cert_type = cert.get("type", "UNKNOWN")
        jws = cert.get("jws") or ""
        
        # ── Convert date string → ISO 8601 timestamp ──────────────────────────
        # DB stores dates like "January 26, 2026" or "2026-01-26" or already ISO
        import re
        from datetime import datetime, timezone

        def to_iso(date_str):
            if not date_str or date_str == "Unknown":
                return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            s = str(date_str).strip()
            # Already full ISO
            if re.match(r'\d{4}-\d{2}-\d{2}T\d{2}:\d{2}', s):
                # Ensure 'Z' suffix
                return s if s.endswith('Z') else s + 'Z'
            # Date-only ISO  2026-01-26
            m = re.match(r'(\d{4})-(\d{2})-(\d{2})', s)
            if m:
                return f"{s}T00:00:00Z"
            # Human readable  "January 26, 2026"
            for fmt in ("%B %d, %Y", "%b %d, %Y", "%d %B %Y", "%d %b %Y"):
                try:
                    dt = datetime.strptime(s, fmt)
                    return dt.strftime("%Y-%m-%dT%H:%M:%SZ")
                except ValueError:
                    pass
            # Give up — return now
            return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        completed_on_iso = to_iso(date)

        # proof.created = when the cert record entered our system
        created_at_raw = cert.get("createdAt")
        if created_at_raw:
            proof_created_iso = to_iso(str(created_at_raw))
        else:
            proof_created_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

        # QR Content Generation Logic (Optimal Storage / No Redundant Storage)
        raw_qr_data = cert.get("rawQrData")
        if raw_qr_data:
            qr_string = str(raw_qr_data)
        elif cert_type == "COURSERA":
            verify_url = cert.get("verificationData", {}).get("verifyUrl")
            qr_string = verify_url if verify_url else "No URL found"

        elif cert_type == "INFOSYS":
            # Reconstruct the W3C VerifiableCredential JSON identically to original Infosys format
            vc_format = {
                "@context": [
                    "https://www.w3.org/2018/credentials/v1",
                    "https://verify.onwingspan.com/certificate-context.json"
                ],
                "type": ["VerifiableCredential"],
                "issuanceDate": "2021-08-27T10:57:57.237Z",  # Platform constant
                "credentialSubject": {
                    "type": "Person",
                    "issuedTo": name,
                    "course": course,
                    "completedOn": completed_on_iso   # Real date from DB as ISO
                },
                "issuer": "did:web:sunbirdrc.dev/vc/skill",
                "proof": {
                    "type": "Ed25519Signature2018",
                    "created": proof_created_iso,     # Real upload timestamp from DB
                    "verificationMethod": "did:india",
                    "proofPurpose": "assertionMethod",
                    "jws": jws                        # Real JWS signature from DB
                }
            }
            # Compact JSON — no whitespace overhead — identical to original cert QR
            qr_string = json.dumps(vc_format, separators=(',', ':'))
        else:
            qr_string = ""


        # File naming: course/name.pdf as user requested "download by cert name like html/css/react"
        # Create subdirectory for course? Or just filename?
        # User said "download by cert name like html/css/react/node".
        # This implies a structure like output/html/vikram.pdf or output/vikram_html.pdf
        
        safe_course = "".join([c for c in course if c.isalnum() or c in (' ', '-', '_')]).strip()
        safe_name = "".join([c for c in name if c.isalnum() or c in (' ', '-', '_')]).strip()
        
        # organizing by course folder
        course_dir = os.path.join(OUTPUT_DIR, safe_course)
        if not os.path.exists(course_dir):
            os.makedirs(course_dir)
            
        filename = f"{safe_name}.pdf"
        filepath = os.path.join(course_dir, filename)

        if cert_type == "INFOSYS":
            # Generate QR Code Image
            qr = qrcode.QRCode(
                version=1,
                error_correction=qrcode.constants.ERROR_CORRECT_H, # High error correction for aesthetics
                box_size=10,
                border=4,
            )
            qr.add_data(qr_string)
            qr.make(fit=True)
            img = qr.make_image(fill_color="black", back_color="white")
            qr_path = os.path.join(OUTPUT_DIR, "temp_qr.png")
            img.save(qr_path)

        # Create PDF
        # Assuming Landscape A4 like standard certs.
        # Use fitz to get dimensions earlier? 
        # But reportlab standard A4 is fine.
        
        c = canvas.Canvas(filepath, pagesize=landscape(A4))
        width, height = landscape(A4)

        # Background (White for now, but placeholder for template)
        # If template exists, draw it.
        # template_path = os.path.join(os.path.dirname(__file__), "template.png")
        # if os.path.exists(template_path):
        #    c.drawImage(template_path, 0, 0, width=width, height=height)
        
        # Text Layout (Guessing based on typical certificates)
        c.setFont("Helvetica-Bold", 30)
        c.drawCentredString(width / 2, height - 100, "Certificate of Completion")
        
        c.setFont("Helvetica", 20)
        c.drawCentredString(width / 2, height - 160, "This is to certify that")
        
        c.setFont("Helvetica-Bold", 40)
        c.drawCentredString(width / 2, height - 220, name)
        
        c.setFont("Helvetica", 20)
        c.drawCentredString(width / 2, height - 280, "has successfully completed the course")
        
        c.setFont("Helvetica-Bold", 30)
        c.drawCentredString(width / 2, height - 340, course)
        
        c.setFont("Helvetica", 15)
        c.drawCentredString(width / 2, height - 400, f"Date: {date}")

        if cert_type == "COURSERA":
            verify_url = cert.get("verificationData", {}).get("verifyUrl", "")
            if verify_url:
                c.setFont("Helvetica", 12)
                c.drawCentredString(width / 2, height - 440, f"Verify at: {verify_url}")

        # Draw QR Code only for INFOSYS
        if cert_type == "INFOSYS":
            qr_size = 100
            c.drawImage(qr_path, 50, 50, width=qr_size, height=qr_size)
        
        c.save()
        print(f"Generated: {filepath}")

    # clean up temp qr
    if os.path.exists(os.path.join(OUTPUT_DIR, "temp_qr.png")):
        os.remove(os.path.join(OUTPUT_DIR, "temp_qr.png"))

if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Generate certificate PDFs from DB.")
    parser.add_argument("--student", type=str, help="Student name filter (partial match)", default=None)
    parser.add_argument("--course", type=str, help="Course name filter (partial match)", default=None)
    args = parser.parse_args()
    generate_certificate(course_name=args.course, student_name=args.student)
