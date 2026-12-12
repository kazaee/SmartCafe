"""منطق سادهٔ کافه؛ این توابع همگی در نسخهٔ وب استفاده می‌شوند."""

import random
import string
from datetime import datetime

import data


def get_menu():
    """ساخت منو برای نمایش در سایت و پنل مدیر."""
    items = []
    for name, price in data.menu.items():
        items.append({
            "name": name,
            "title": data.titles[name],
            "price": price,
            "stock": data.stock.get(name, 0),
            "category": data.categories[name]
        })
    return items


def check_stock(name, qty):
    return data.stock.get(name, 0) >= qty


def validate_order(body):
    """ورودی نامعتبر پیام خطا دارد؛ در ورودی درست متن خالی برمی‌گردد."""
    if not isinstance(body, dict):
        return "اطلاعات سفارش معتبر نیست."
    name = body.get("customer_name")
    if not isinstance(name, str) or not name.strip() or len(name.strip()) > 80:
        return "نام مشتری باید بین ۱ تا ۸۰ حرف باشد."
    table = body.get("table")
    if type(table) is not int or table not in data.tables:
        return "شماره میز معتبر نیست."
    code = body.get("code", "")
    if not isinstance(code, str):
        return "کد تخفیف معتبر نیست."
    if code.strip() and code.strip().upper() not in data.codes:
        return "کد تخفیف معتبر نیست."
    items = body.get("items")
    if not isinstance(items, list) or not items:
        return "سبد خرید خالی است."
    for item in items:
        if not isinstance(item, dict):
            return "ساختار ردیف سفارش معتبر نیست."
        product = item.get("name")
        if not isinstance(product, str) or product not in data.menu:
            return "یکی از محصولات در منو وجود ندارد."
        qty = item.get("qty")
        if type(qty) is not int or qty <= 0:
            return "تعداد باید عدد صحیح و بیشتر از صفر باشد."
    return ""


def build_order(items):
    """تجمیع محصولات تکراری و ساخت لیست تاپل‌های (نام، تعداد)."""
    requested = {}
    for item in items:
        name = item["name"]
        requested[name] = requested.get(name, 0) + item["qty"]
    return list(requested.items())


def get_unit_price(name, happy_hour=False):
    price = data.menu[name]
    if happy_hour and name in data.cold_drinks:
        price = int(price * 0.8)
    return price


def calculate_total(order, happy_hour=False):
    total = 0
    for name, qty in order:
        total += get_unit_price(name, happy_hour) * qty
    return total


def get_discount_percent(total, code):
    if total > 200000:
        percent = 10
    elif total > 100000:
        percent = 5
    else:
        percent = 0
    return max(percent, data.codes.get(code.strip().upper(), 0))


def apply_discount(total, percent=0):
    # ابتدا مبلغ تخفیف صحیح می‌شود تا خطای اعشاری مبلغ پول ایجاد نشود.
    return total - total * percent // 100


def get_free_item(order, next_visit):
    """هدیه فقط از موجودی باقی‌مانده پس از سفارش انتخاب می‌شود."""
    if next_visit % 10 != 0:
        return None
    requested = dict(order)
    available = []
    for name in data.cold_drinks:
        if data.stock.get(name, 0) - requested.get(name, 0) > 0:
            available.append(name)
    if available:
        return random.choice(available)
    return None


def generate_discount_code():
    code = "".join(random.choices(string.ascii_uppercase, k=6))
    while code in data.codes:
        code = "".join(random.choices(string.ascii_uppercase, k=6))
    data.codes[code] = 10
    return code


def create_invoice(order, customer, code="", now=None):
    """ساخت فاکتور، بدون کم‌کردن موجودی یا ثبت فروش."""
    if now is None:
        now = datetime.now()
    name, table, entry_time = customer
    happy_hour = 14 <= now.hour < 16
    subtotal = calculate_total(order, happy_hour)
    percent = get_discount_percent(subtotal, code)
    after_discount = apply_discount(subtotal, percent)
    lucky_discount = 0
    items = []
    for product, qty in order:
        price = get_unit_price(product, happy_hour)
        if product == data.daily_lucky_pick:
            lucky_discount += price * qty * 10 // 100
        items.append({
            "name": product, "title": data.titles[product],
            "quantity": qty, "unit_price": price, "total": price * qty
        })
    final_total = max(0, after_discount - lucky_discount)
    next_visit = data.visits.get(name, 0) + 1
    free_item = get_free_item(order, next_visit)
    if free_item:
        items.append({
            "name": free_item, "title": data.titles[free_item],
            "quantity": 1, "unit_price": 0, "total": 0, "free": True
        })
    product_names = [data.titles[product] for product, qty in order]
    product_names.sort()
    return {
        "id": len(data.invoices) + 1,
        "customer": name, "table": table,
        "date": now.strftime("%Y-%m-%d"), "time": entry_time,
        "items": items, "rows": len(order),
        "total_items": sum(qty for product, qty in order),
        "sorted_names": product_names,
        "subtotal": subtotal, "discount_percent": percent,
        "base_discount": subtotal - after_discount,
        "lucky_discount": lucky_discount,
        "discount_amount": subtotal - final_total,
        "final_total": final_total, "happy_hour": happy_hour,
        "lucky_pick": data.daily_lucky_pick, "free_item": free_item,
        "visit": next_visit, "new_discount_code": None
    }


def register_order(order, customer, invoice):
    """ثبت فروش فقط بعد از معتبر بودن تمام ردیف‌ها انجام می‌شود."""
    for name, qty in order:
        data.stock[name] -= qty
        data.sales[name] = data.sales.get(name, 0) + qty
    free_item = invoice["free_item"]
    if free_item:
        data.stock[free_item] -= 1
        data.sales[free_item] = data.sales.get(free_item, 0) + 1
    data.customers.append(customer)
    data.visits[customer[0]] = invoice["visit"]
    data.revenue += invoice["final_total"]
    if invoice["final_total"] > 300000:
        invoice["new_discount_code"] = generate_discount_code()
    data.invoices.append(invoice)


def restock(name, qty):
    if not isinstance(name, str) or name not in data.menu:
        return "محصول در منو وجود ندارد."
    if type(qty) is not int or qty <= 0:
        return "تعداد شارژ باید عدد صحیح و بیشتر از صفر باشد."
    data.stock[name] = data.stock.get(name, 0) + qty
    return ""
