# Micronsoft POS – Technical Assessment

Full-stack solution for the Micronsoft Solutions Software Engineering Internship assessment.

**Stack:** Python (Django 4.2) · React 18 · MySQL

---

## Project Structure

```
pos_project/
├── backend/                  # Django project
│   ├── api/
│   │   ├── models.py         # Product, Transaction, Order, OrderItem
│   │   ├── views.py          # All 3 challenge endpoints
│   │   ├── urls.py
│   │   └── management/
│   │       └── commands/
│   │           └── populate_data.py   # 100k record seeder
│   ├── pos_project/
│   │   ├── settings.py
│   │   └── urls.py
│   ├── manage.py
│   └── requirements.txt
├── frontend/                 # React app
│   ├── src/
│   │   ├── pages/
│   │   │   ├── POS.jsx       # Point-of-Sale UI
│   │   │   └── Analytics.jsx # Dashboard
│   │   └── components/
│   │       └── Receipt.jsx   # 80mm thermal receipt
│   └── package.json
└── load_test/
    └── concurrency_test.py   # Challenge 01 proof script
```

---

## 1. Local Setup

### Prerequisites
- Python 3.10+
- Node.js 18+
- MySQL 8.0+

### MySQL – Create the database

```sql
CREATE DATABASE pos_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

### Backend

```bash
cd backend

# Create and activate virtual environment
python -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate

# Install dependencies
pip install -r requirements.txt

# Configure database credentials (edit settings.py or use env vars)
export DB_NAME=pos_db
export DB_USER=root
export DB_PASSWORD=yourpassword
export DB_HOST=127.0.0.1
export DB_PORT=3306

# Run migrations
python manage.py makemigrations
python manage.py migrate

# Start server
python manage.py runserver
```

The API is now live at `http://127.0.0.1:8000`.

### Frontend

```bash
cd frontend
npm install
npm start
```

The React app opens at `http://localhost:3000`.

---

## 2. Populate the Database (Challenge 02)

With the Django server running and migrations applied:

```bash
cd backend
python manage.py populate_data
```

This command:
- Creates **10 sample products** (idempotent — safe to run multiple times)
- Deletes any existing transactions and inserts **100,000 new transaction records** spread randomly across the last 6 months using `bulk_create` in batches of 5,000

Expected output:
```
Creating products...
  10 products ready
Generating 100,000 transactions (this may take ~30s)...
  Inserted 5000 records...
  ...
✓ 100,000 transactions created successfully
```

---

## 3. Run the Load Test (Challenge 01)

Make sure the Django server is running and `populate_data` has been executed.

```bash
cd load_test
pip install requests
python concurrency_test.py
```

The script fires **100 concurrent threads** each making a `POST /api/purchase/` request for the "Flash Sale Widget" (50 units stock). Expected output:

```
============================================================
  High-Concurrency Flash Sale Load Test
============================================================
  Completed in : 0.84s
  Total requests : 100
  ✅ Successful purchases : 50
  ⛔ Rejected (out of stock) : 50
  ❌ Errors : 0
  Min remaining stock seen : 0
  ✅ PASS: Stock never dropped below zero.
  ✅ PASS: At most 50 units sold (50 purchases succeeded).
============================================================
```

---

## 4. API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/products/` | List all products |
| POST | `/api/purchase/` | Flash-sale purchase (concurrency-safe) |
| GET | `/api/analytics/` | Daily revenue + top 5 products |
| POST | `/api/checkout/` | POS checkout (atomic transaction) |

### POST /api/purchase/
```json
{ "product_id": 10, "quantity": 1 }
```

### POST /api/checkout/
```json
{
  "items": [
    { "product_id": 1, "quantity": 2 },
    { "product_id": 3, "quantity": 1 }
  ]
}
```

---

## 5. Technical Approach

### Challenge 01 – High-Concurrency (SELECT FOR UPDATE)

The core problem: 500 simultaneous requests arriving within the same millisecond could each read `stock = 50`, all pass the stock check, and over-sell.

**Solution:** `SELECT ... FOR UPDATE` inside `transaction.atomic()`.

```python
with transaction.atomic():
    product = Product.objects.select_for_update().get(id=product_id)
    if product.stock < quantity:
        return 409  # Conflict — not enough stock
    product.stock = F('stock') - quantity
    product.save()
```

- `select_for_update()` acquires a **row-level exclusive lock** in MySQL.
- While one transaction holds the lock, all other transactions trying to lock the same row **block and wait** — they do not read a stale value.
- `F('stock') - quantity` performs the decrement **atomically at the database level**, avoiding a Python read-modify-write race.
- The lock is released only when the `atomic()` block commits or rolls back.
- Result: exactly 50 purchases succeed; all remaining 50 get a `409 Conflict`.

### Challenge 02 – Query Optimisation

**Indexes** added on the `Transaction` model:
- `created_at` — for the 30-day date range filter
- `(created_at, total_amount)` — composite for the revenue aggregation
- `product_name` — for the GROUP BY product aggregation

**Query strategy:**
- Both the daily revenue and top-5 queries are single SQL statements using Django's `annotate` + `values` + `Sum` — no Python-level iteration over 100k rows.
- `TruncDate('created_at')` lets MySQL group by calendar day in one pass.
- `bulk_create` with `BATCH_SIZE = 5000` is used in the seeder to insert 100k records efficiently without 100k individual INSERT round-trips.

### Challenge 03 – POS Transactional Integrity

```python
with transaction.atomic():
    for item in items_data:
        product = Product.objects.select_for_update().get(id=item['product_id'])
        if product.stock < quantity:
            raise ValueError(...)  # triggers full rollback
        # decrement stock, create OrderItem, create Transaction record
    Order.objects.create(...)
    OrderItem.objects.bulk_create(order_items)
```

- Every write (stock decrement, order, order items, analytics transaction) happens inside a single `atomic()` block.
- If **any** product is out of stock or missing, a `ValueError` is raised, which causes Django to **roll back the entire block** — no partial orders, no phantom stock decrements.
- `select_for_update()` also prevents concurrent checkouts from overselling the same item.
- The receipt component is styled to **80mm thermal printer width** (302px) and includes a `@media print` rule with `@page { size: 80mm auto; margin: 0; }`.
