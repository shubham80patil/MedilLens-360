import requests
import json

BASE_URL = "http://localhost:8000"

def test_api():
    print("Testing API...")
    
    # 1. Get Profile (should be empty or existing)
    try:
        res = requests.get(f"{BASE_URL}/profile")
        print(f"GET /profile: {res.status_code}")
        print(res.json())
    except Exception as e:
        print(f"GET /profile failed: {e}")

    # 2. Post Profile
    profile_data = {
        "name": "Test User",
        "age": "25",
        "allergies": ["Peanuts"],
        "conditions": ["Asthma"]
    }
    try:
        res = requests.post(f"{BASE_URL}/profile", json=profile_data)
        print(f"POST /profile: {res.status_code}")
        print(res.json())
    except Exception as e:
        print(f"POST /profile failed: {e}")

    # 3. Get Profile Again
    try:
        res = requests.get(f"{BASE_URL}/profile")
        print(f"GET /profile (after update): {res.status_code}")
        print(res.json())
        assert res.json()["name"] == "Test User"
    except Exception as e:
        print(f"GET /profile (check) failed: {e}")

    # 4. Get Prescriptions
    try:
        res = requests.get(f"{BASE_URL}/prescriptions")
        print(f"GET /prescriptions: {res.status_code}")
        print(res.json())
    except Exception as e:
        print(f"GET /prescriptions failed: {e}")

if __name__ == "__main__":
    test_api()
