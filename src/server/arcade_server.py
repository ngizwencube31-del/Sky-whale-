#!/usr/bin/env python3
"""
SkyWhale Arcade — Live Console Web Server
Binds to 0.0.0.0:8080 and delivers the live, interactive, playable
arcade console experience directly in the browser.
"""

import os
import sys
from http.server import HTTPServer, SimpleHTTPRequestHandler

PORT = 8080
WEB_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "../../web_arcade"))

class ArcadeHTTPHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=WEB_DIR, **kwargs)

    def end_headers(self):
        # Enable CORS and iframe embedding for Arena Live Preview
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
        self.send_header("Cache-Control", "no-cache, no-store, must-revalidate")
        super().end_headers()

def run_server():
    server_address = ("0.0.0.0", PORT)
    httpd = HTTPServer(server_address, ArcadeHTTPHandler)
    print("=" * 70)
    print(f"  🕹️  SkyWhale Arcade — Live Web Console Server Running")
    print(f"  URL: http://0.0.0.0:{PORT} (Delivering Live Interactive Arcade Preview)")
    print("=" * 70)
    try:
        httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n[+] Server stopped.")

if __name__ == "__main__":
    run_server()
