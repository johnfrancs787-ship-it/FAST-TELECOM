import os
import hmac
from flask import Flask, request, jsonify

app = Flask(__name__)

API_TOKEN = os.environ.get("FSTCALL_API_TOKEN", "")


@app.get("/health")
def health():
    return jsonify({
        "status": "online",
        "service": "FST-CALL SIP Bridge"
    })


@app.post("/sip/test")
def sip_test():
    if not API_TOKEN:
        return jsonify({"error": "Server token not configured"}), 500

    auth = request.headers.get("Authorization", "")
    expected = "Bearer " + API_TOKEN

    if not hmac.compare_digest(auth, expected):
        return jsonify({"error": "Unauthorized"}), 401

    return jsonify({
        "status": "received",
        "message": "SIP test endpoint ready"
    })


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5080)