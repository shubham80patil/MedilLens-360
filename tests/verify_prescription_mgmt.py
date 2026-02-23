import requests
import time
import os

BASE_URL = "http://localhost:8000"

def verify_api():
    print("Verifying API...")
    
    # Check Health
    try:
        res = requests.get(f"{BASE_URL}/health")
        if res.status_code == 200:
            print("✅ Backend is running")
        else:
            print(f"❌ Backend returned {res.status_code}")
            return
    except Exception as e:
        print(f"❌ Failed to connect to backend: {e}")
        return

    # Check Prescriptions (should be empty)
    try:
        res = requests.get(f"{BASE_URL}/prescriptions")
        if res.status_code == 200:
            data = res.json()
            if len(data) == 0:
                print("✅ Prescriptions list is empty (DB reset confirmed)")
            else:
                print(f"⚠️ Prescriptions list has {len(data)} items (DB might not be reset)")
        else:
            print(f"❌ Failed to fetch prescriptions: {res.text}")
    except Exception as e:
        print(f"❌ Failed to fetch prescriptions: {e}")

    # Check Database File
    if os.path.exists("backend/medilens_v2.db"):
        print("✅ New DB file 'medilens_v2.db' exists")
    else:
        # It might be in current dir if run from root
        if os.path.exists("medilens_v2.db"):
             print("✅ New DB file 'medilens_v2.db' exists (in root)")
        elif os.path.exists("d:/Research-Project/backend/medilens_v2.db"):
             print("✅ New DB file 'medilens_v2.db' exists (absolute)")
        else:
             print("⚠️ New DB file not found yet")

if __name__ == "__main__":
    verify_api()
