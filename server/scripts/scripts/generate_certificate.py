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
        qr_content = cert.get("qrData", {})
        
        # Convert QR content back to string
        if isinstance(qr_content, dict):
             if "raw" in qr_content:
                 qr_string = qr_content["raw"]
             else:
                 qr_string = json.dumps(qr_content)
        else:
            qr_string = str(qr_content)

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

        # Draw QR Code
        # Usually bottom left or right.
        qr_size = 100
        c.drawImage(qr_path, 50, 50, width=qr_size, height=qr_size)
        
        c.save()
        print(f"Generated: {filepath}")

    # clean up temp qr
    if os.path.exists(os.path.join(OUTPUT_DIR, "temp_qr.png")):
        os.remove(os.path.join(OUTPUT_DIR, "temp_qr.png"))

if __name__ == "__main__":
    # Generate all by default
    generate_certificate()
