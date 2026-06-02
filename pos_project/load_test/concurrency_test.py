"""
Load Test Script – Challenge 01: High-Concurrency Flash Sale
============================================================
Fires 100 concurrent purchase requests against POST /api/purchase/
and verifies stock never drops below zero.

Usage:
    python load_test/concurrency_test.py

Requirements:
    pip install requests

Before running:
    1. Make sure the Django server is running (python manage.py runserver)
    2. Ensure the flash sale product exists (id=10, stock=50 by default)
       Or run: python manage.py populate_data
"""

import threading
import requests
import time
from collections import Counter

# ── Config ────────────────────────────────────────────────────────────────────
BASE_URL = "http://127.0.0.1:8000"
ENDPOINT = f"{BASE_URL}/api/purchase/"
PRODUCT_ID = 10          # "Flash Sale Widget" with 50 units stock
NUM_THREADS = 100        # concurrent requests
QUANTITY_PER_REQUEST = 1
# ─────────────────────────────────────────────────────────────────────────────

results = []
lock = threading.Lock()


def make_purchase(thread_id):
    try:
        resp = requests.post(
            ENDPOINT,
            json={"product_id": PRODUCT_ID, "quantity": QUANTITY_PER_REQUEST},
            timeout=10,
        )
        data = resp.json()
        with lock:
            results.append({
                "thread": thread_id,
                "status": resp.status_code,
                "success": data.get("success", False),
                "remaining": data.get("remaining_stock", data.get("remaining", "N/A")),
                "error": data.get("error", None),
            })
    except Exception as e:
        with lock:
            results.append({
                "thread": thread_id,
                "status": 500,
                "success": False,
                "remaining": "N/A",
                "error": str(e),
            })


def run_load_test():
    print("=" * 60)
    print("  High-Concurrency Flash Sale Load Test")
    print("=" * 60)
    print(f"  Endpoint : {ENDPOINT}")
    print(f"  Threads  : {NUM_THREADS}")
    print(f"  Product  : ID={PRODUCT_ID}")
    print(f"  Stock    : 50 units (set by populate_data)")
    print("=" * 60)
    print()

    threads = [threading.Thread(target=make_purchase, args=(i,)) for i in range(NUM_THREADS)]

    start = time.perf_counter()
    for t in threads:
        t.start()
    for t in threads:
        t.join()
    elapsed = time.perf_counter() - start

    # ── Analyse results ───────────────────────────────────────────────────────
    status_counts = Counter(r["status"] for r in results)
    success_count = sum(1 for r in results if r["success"])
    conflict_count = sum(1 for r in results if r["status"] == 409)
    error_count = sum(1 for r in results if r["status"] not in (200, 409))

    remaining_values = [r["remaining"] for r in results if isinstance(r["remaining"], int)]
    min_remaining = min(remaining_values) if remaining_values else "N/A"

    print(f"  Completed in : {elapsed:.2f}s")
    print(f"  Total requests : {len(results)}")
    print(f"  ✅ Successful purchases : {success_count}")
    print(f"  ⛔ Rejected (out of stock) : {conflict_count}")
    print(f"  ❌ Errors : {error_count}")
    print(f"  Status breakdown : {dict(status_counts)}")
    print(f"  Min remaining stock seen : {min_remaining}")
    print()

    # ── Integrity check ───────────────────────────────────────────────────────
    if isinstance(min_remaining, int) and min_remaining < 0:
        print("  ❌ FAIL: Stock dropped below zero! Concurrency issue detected.")
    else:
        print("  ✅ PASS: Stock never dropped below zero.")

    if success_count > 50:
        print(f"  ❌ FAIL: More than 50 units were sold! ({success_count} purchases succeeded)")
    else:
        print(f"  ✅ PASS: At most 50 units sold ({success_count} purchases succeeded).")

    print()
    print("=" * 60)


if __name__ == "__main__":
    run_load_test()
