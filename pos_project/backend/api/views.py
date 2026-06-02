import uuid
import random
from datetime import datetime, timedelta
from decimal import Decimal

from django.db import transaction
from django.db.models import Sum, F
from django.db.models.functions import TruncDate
from django.utils import timezone

from rest_framework.decorators import api_view
from rest_framework.response import Response
from rest_framework import status

from .models import Product, Transaction, Order, OrderItem


# ─────────────────────────────────────────────
# Challenge 01 – High-Concurrency Flash Sale
# ─────────────────────────────────────────────

@api_view(['POST'])
def purchase(request):
    """
    POST /api/purchase/
    Body: { "product_id": <int>, "quantity": <int> }

    Uses SELECT ... FOR UPDATE inside an atomic block to guarantee
    stock never drops below zero even with 500+ simultaneous requests.
    """
    product_id = request.data.get('product_id')
    quantity = int(request.data.get('quantity', 1))

    if not product_id:
        return Response({'error': 'product_id is required'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        with transaction.atomic():
            # Row-level lock: only one transaction can hold this lock at a time
            product = Product.objects.select_for_update().get(id=product_id)

            if product.stock < quantity:
                return Response(
                    {'error': 'Insufficient stock', 'remaining': product.stock},
                    status=status.HTTP_409_CONFLICT
                )

            product.stock = F('stock') - quantity
            product.save(update_fields=['stock'])
            product.refresh_from_db()

            return Response({
                'success': True,
                'product': product.name,
                'purchased': quantity,
                'remaining_stock': product.stock,
            }, status=status.HTTP_200_OK)

    except Product.DoesNotExist:
        return Response({'error': 'Product not found'}, status=status.HTTP_404_NOT_FOUND)


# ─────────────────────────────────────────────
# Challenge 02 – Analytics API
# ─────────────────────────────────────────────

@api_view(['GET'])
def analytics(request):
    """
    GET /api/analytics/
    Returns daily revenue for the last 30 days + Top 5 products.
    Optimised with DB-level aggregation and indexed columns.
    """
    now = timezone.now()
    thirty_days_ago = now - timedelta(days=30)

    # Daily revenue – single DB query with GROUP BY date
    daily_qs = (
        Transaction.objects
        .filter(created_at__gte=thirty_days_ago)
        .annotate(date=TruncDate('created_at'))
        .values('date')
        .annotate(revenue=Sum('total_amount'))
        .order_by('date')
    )

    daily_revenue = [
        {'date': str(row['date']), 'revenue': float(row['revenue'])}
        for row in daily_qs
    ]

    # Top 5 products by total revenue – single DB query
    top_products_qs = (
        Transaction.objects
        .filter(created_at__gte=thirty_days_ago)
        .values('product_name')
        .annotate(
            total_revenue=Sum('total_amount'),
            total_units=Sum('quantity'),
        )
        .order_by('-total_revenue')[:5]
    )

    top_products = [
        {
            'product': row['product_name'],
            'revenue': float(row['total_revenue']),
            'units_sold': row['total_units'],
        }
        for row in top_products_qs
    ]

    return Response({
        'period': '30 days',
        'daily_revenue': daily_revenue,
        'top_products': top_products,
    })


# ─────────────────────────────────────────────
# Challenge 03 – POS Checkout
# ─────────────────────────────────────────────

@api_view(['POST'])
def checkout(request):
    """
    POST /api/checkout/
    Body: {
        "items": [
            {"product_id": <int>, "quantity": <int>},
            ...
        ]
    }
    Uses transaction.atomic() so that if any item fails, the whole order rolls back.
    """
    items_data = request.data.get('items', [])

    if not items_data:
        return Response({'error': 'Cart is empty'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        with transaction.atomic():
            receipt_number = f"RCP-{uuid.uuid4().hex[:8].upper()}"
            order_total = Decimal('0.00')
            order_items = []
            receipt_lines = []

            for item in items_data:
                product_id = item.get('product_id')
                quantity = int(item.get('quantity', 1))

                # Lock each product row to prevent race conditions
                product = Product.objects.select_for_update().get(id=product_id)

                if product.stock < quantity:
                    raise ValueError(f"Insufficient stock for '{product.name}'")

                subtotal = product.price * quantity
                order_total += subtotal

                product.stock = F('stock') - quantity
                product.save(update_fields=['stock'])

                order_items.append(
                    OrderItem(
                        product=product,
                        quantity=quantity,
                        unit_price=product.price,
                        subtotal=subtotal,
                    )
                )

                # Also record in Transaction table for analytics
                Transaction.objects.create(
                    product=product,
                    product_name=product.name,
                    quantity=quantity,
                    unit_price=product.price,
                    total_amount=subtotal,
                    created_at=timezone.now(),
                )

                receipt_lines.append({
                    'name': product.name,
                    'qty': quantity,
                    'unit_price': float(product.price),
                    'subtotal': float(subtotal),
                })

            order = Order.objects.create(
                total_amount=order_total,
                receipt_number=receipt_number,
            )

            for oi in order_items:
                oi.order = order
            OrderItem.objects.bulk_create(order_items)

            return Response({
                'success': True,
                'receipt_number': receipt_number,
                'items': receipt_lines,
                'total': float(order_total),
                'created_at': order.created_at.isoformat(),
            }, status=status.HTTP_201_CREATED)

    except Product.DoesNotExist:
        return Response({'error': 'One or more products not found'}, status=status.HTTP_404_NOT_FOUND)
    except ValueError as e:
        return Response({'error': str(e)}, status=status.HTTP_409_CONFLICT)


# ─────────────────────────────────────────────
# Helper – List products
# ─────────────────────────────────────────────

@api_view(['GET'])
def product_list(request):
    products = Product.objects.all().values('id', 'name', 'price', 'stock', 'category', 'image_emoji')
    return Response(list(products))
