from pymongo import MongoClient
import os
from dotenv import load_dotenv

load_dotenv()
MONGO_URI = os.getenv("MONGO_URI") or "mongodb://127.0.0.1:27017/certificate-verifier"

client = MongoClient(MONGO_URI)
db = client.get_database()
collection = db.certificates

count = collection.count_documents({})
print(f"Total Certificates: {count}")

for cert in collection.find():
    print(f"Name: {cert.get('name')}, Course: {cert.get('courseName')}, Date: {cert.get('date')}")
    # print(f"JWS: {cert.get('jws')[:50]}...")
