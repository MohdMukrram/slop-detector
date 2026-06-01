# /// script
# dependencies = [
#   "requests",
# ]
# ///

import requests
import json

url = "http://127.0.0.1:8000/api/analyze"
payload = {
    "text": "The Treaty of Portsmouth formally ended the 1904–05 Russo-Japanese War. It was signed on September 5, 1905."
}

print("[*] Sending request to local FastAPI server...")
try:
    response = requests.post(url, json=payload)
    print(f"Status Code: {response.status_code}")
    print("Response JSON:")
    print(json.dumps(response.json(), indent=2))
except Exception as e:
    print(f"[-] Request failed: {e}")
