import requests
import argparse
from pymongo import MongoClient
from dotenv import load_dotenv
import os

# Load environment variables
load_dotenv()
MONGO_URI = os.getenv("MONGO_URI") or "mongodb://127.0.0.1:27017/certificate-verifier"

def verify_coursera_certificate(cert_id):
    """
    Verifies a Coursera certificate by its ID using their public verification page
    or API endpoint. Currently hits the webpage and checks for valid text.
    """
    url = f"https://www.coursera.org/api/certificate.v1/?q=byVerifyCode&verifyCode={cert_id}&fields=certificateRecordDTO"
    
    try:
        # Standard user-agent to avoid generic 403 blocks
        headers = {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
        
        response = requests.get(url, headers=headers)
        
        if response.status_code == 200:
            data = response.json()
            if "elements" in data and len(data["elements"]) > 0:
                print(f"✅ Coursera Certificate {cert_id} is VALID.")
                # Can extract learner name or course name here to verify
                return True
            else:
                print(f"❌ Coursera Certificate {cert_id} is INVALID (Not found in their system).")
                return False
        else:
            print(f"⚠️ Could not verify {cert_id}. API responded with status {response.status_code}")
            return False
            
    except Exception as e:
        print(f"Error checking certificate {cert_id}: {str(e)}")
        return False

def verify_all_coursera():
    try:
        client = MongoClient(MONGO_URI)
        db = client.get_database()
        collection = db.certificates
    except Exception as e:
        print(f"Error connecting to MongoDB: {e}")
        return

    # Find all Coursera certs
    coursera_certs = list(collection.find({"type": "COURSERA"}))
    
    if not coursera_certs:
        print("No Coursera certificates found in the database.")
        return

    print(f"Found {len(coursera_certs)} Coursera certificates. Verifying...")
    
    valid_count = 0
    invalid_count = 0
    
    for cert in coursera_certs:
        # Extract cert ID from verificationData
        cert_id = None
        verify_data = cert.get("verificationData", {})
        
        if isinstance(verify_data, dict):
            cert_id = verify_data.get("certId")
            
        if not cert_id:
            # Try to extract from verifyUrl
            verify_url = verify_data.get("verifyUrl", "")
            if verify_url and "verify/" in verify_url:
                cert_id = verify_url.split("verify/")[-1].strip()
        
        if not cert_id:
            print(f"⚠️ Could not find a valid Cert ID for {cert.get('name', 'Unknown')}'s certificate in DB.")
            continue
            
        print(f"\nChecking {cert.get('name', 'Unknown')} - {cert.get('courseName', 'Unknown')}")
        
        is_valid = verify_coursera_certificate(cert_id)
        if is_valid:
            valid_count += 1
            # Could update DB status here to "API_VERIFIED: True"
        else:
            invalid_count += 1
            
    print(f"\n--- Verification Complete ---")
    print(f"Valid: {valid_count}")
    print(f"Invalid/Failed: {invalid_count}")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Verify Coursera certificates via API")
    parser.add_argument("--id", type=str, help="Verify a specific Coursera Certificate ID")
    
    args = parser.parse_args()
    
    if args.id:
        verify_coursera_certificate(args.id)
    else:
        verify_all_coursera()
