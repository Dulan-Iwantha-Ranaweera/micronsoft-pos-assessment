"""
Management command: python manage.py populate_data
Populates the database with:
  - 10 sample products
  - 100,000 transaction records spread across the last 6 months
"""
import random
from datetime import datetime, timedelta
from decimal import Decimal

from django.core.management.base import BaseCommand
from django.utils import timezone

from api.models import Product, Transaction


PRODUCTS = [
    ("Espresso Shot",        Decimal("2.50"),  200, "Beverages",   "☕"),
    ("Cappuccino",           Decimal("4.00"),  150, "Beverages",   "🫖"),
    ("Croissant",            Decimal("3.00"),  100, "Bakery",      "🥐"),
    ("Club Sandwich",        Decimal("8.50"),   80, "Food",        "🥪"),
    ("Caesar Salad",         Decimal("7.00"),   60, "Food",        "🥗"),
    ("Chocolate Cake",       Decimal("5.50"),   90, "Desserts",    "🍰"),
    ("Orange Juice",         Decimal("3.50"),  120, "Beverages",   "🍊"),
    ("Mineral Water",        Decimal("1.50"),  300, "Beverages",   "💧"),
    ("Cheese Burger",        Decimal("9.00"),   50, "Food",        "🍔"),
    ("Flash Sale Widget",    Decimal("19.99"),  50, "Electronics", "⚡"),
]

BATCH_SIZE = 5000


class Command(BaseCommand):
    help = 'Populate DB with sample products and 100,000 transaction records'

    def handle(self, *args, **options):
        self.stdout.write('Creating products...')
        products = []
        for name, price, stock, category, emoji in PRODUCTS:
            p, _ = Product.objects.get_or_create(
                name=name,
                defaults={
                    'price': price,
                    'stock': stock,
                    'category': category,
                    'image_emoji': emoji,
                }
            )
            products.append(p)
        self.stdout.write(self.style.SUCCESS(f'  {len(products)} products ready'))

        self.stdout.write('Generating 100,000 transactions (this may take ~30s)...')
        now = timezone.now()
        six_months_ago = now - timedelta(days=180)
        total_seconds = int((now - six_months_ago).total_seconds())

        Transaction.objects.all().delete()

        batch = []
        for i in range(100_000):
            product = random.choice(products)
            quantity = random.randint(1, 5)
            unit_price = product.price * Decimal(str(round(random.uniform(0.9, 1.1), 2)))
            total = unit_price * quantity
            rand_seconds = random.randint(0, total_seconds)
            created_at = six_months_ago + timedelta(seconds=rand_seconds)

            batch.append(Transaction(
                product=product,
                product_name=product.name,
                quantity=quantity,
                unit_price=unit_price.quantize(Decimal('0.01')),
                total_amount=total.quantize(Decimal('0.01')),
                created_at=created_at,
            ))

            if len(batch) >= BATCH_SIZE:
                Transaction.objects.bulk_create(batch)
                self.stdout.write(f'  Inserted {i + 1} records...')
                batch = []

        if batch:
            Transaction.objects.bulk_create(batch)

        self.stdout.write(self.style.SUCCESS('✓ 100,000 transactions created successfully'))
