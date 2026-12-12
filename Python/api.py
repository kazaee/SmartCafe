"""تنها نقطهٔ اجرای برنامه: py api.py"""

import secrets
import threading
import time
from datetime import datetime
from pathlib import Path

from flask import Flask, jsonify, request, send_from_directory, session

import data
import functions as fn
import reports
import storage

WEBSITE_DIR = Path(__file__).resolve().parent.parent / "Website"
app = Flask(__name__, static_folder=str(WEBSITE_DIR), static_url_path="")
app.secret_key = secrets.token_hex(32)
app.config.update(SESSION_COOKIE_HTTPONLY=True, SESSION_COOKIE_SAMESITE="Strict",
                  MAX_CONTENT_LENGTH=64 * 1024)
order_lock = threading.Lock()
storage.load_state()


@app.before_request
def protect_admin():
    # درخواست تغییردهنده از سایت دیگر پذیرفته نمی‌شود.
    if request.method == "POST":
        origin = request.headers.get("Origin")
        if origin and origin != request.host_url.rstrip("/"):
            return jsonify(success=False, message="مبدأ درخواست معتبر نیست."), 403
    if request.path.startswith("/api/admin/"):
        if request.path != "/api/admin/login" and not session.get("admin"):
            return jsonify(success=False, message="ابتدا وارد حساب مدیر شوید."), 401


@app.get("/")
def home():
    return send_from_directory(WEBSITE_DIR, "index.html")


@app.get("/admin")
def admin_page():
    return send_from_directory(WEBSITE_DIR, "admin.html")


@app.get("/api/health")
def health():
    return jsonify(status="ok", message="Smart Cafe API is running")


@app.get("/api/menu")
def get_menu():
    with order_lock:
        storage.refresh_daily_pick()
        return jsonify(success=True, menu=fn.get_menu(),
                       lucky_pick=data.daily_lucky_pick,
                       happy_hour=14 <= datetime.now().hour < 16)


@app.post("/api/orders")
def create_order():
    body = request.get_json(silent=True)
    with order_lock:
        error = fn.validate_order(body)
        if error:
            return jsonify(success=False, message=error), 400
        order = fn.build_order(body["items"])
        for name, qty in order:
            if not fn.check_stock(name, qty):
                message = f"فقط {data.stock.get(name, 0)} عدد {data.titles[name]} موجود است."
                return jsonify(success=False, message=message), 400
        storage.refresh_daily_pick()
        now = datetime.now()
        customer = (body["customer_name"].strip(), body["table"], now.strftime("%H:%M"))
        invoice = fn.create_invoice(order, customer, body.get("code", ""), now)
        fn.register_order(order, customer, invoice)
        storage.save_state()
        return jsonify(success=True, message="سفارش ثبت شد.", invoice=invoice)


@app.post("/api/admin/login")
def login():
    blocked_until = session.get("blocked_until", 0)
    if time.time() < blocked_until:
        return jsonify(success=False, message="سه تلاش ناموفق؛ ۳۰ ثانیه صبر کنید."), 429
    body = request.get_json(silent=True)
    if not isinstance(body, dict) or body.get("password") != data.admin_password:
        attempts = session.get("attempts", 0) + 1
        session["attempts"] = attempts
        if attempts >= 3:
            session["blocked_until"] = time.time() + 30
            session["attempts"] = 0
            return jsonify(success=False, message="سه تلاش ناموفق؛ ۳۰ ثانیه صبر کنید."), 429
        return jsonify(success=False, message=f"رمز اشتباه است؛ {3 - attempts} فرصت باقی است."), 401
    session.clear()
    session["admin"] = True
    return jsonify(success=True)


@app.post("/api/admin/logout")
def logout():
    session.clear()
    return jsonify(success=True)


@app.get("/api/admin/dashboard")
def dashboard():
    day = request.args.get("date", datetime.now().strftime("%Y-%m-%d"))
    try:
        datetime.strptime(day, "%Y-%m-%d")
    except ValueError:
        return jsonify(success=False, message="تاریخ معتبر نیست."), 400
    with order_lock:
        report = reports.daily_report(day)
        invoices = [invoice for invoice in data.invoices if invoice["date"] == day]
        return jsonify(success=True, menu=fn.get_menu(),
                       orders=list(reversed(invoices)), report=report)


@app.post("/api/admin/restock")
def restock():
    body = request.get_json(silent=True)
    if not isinstance(body, dict):
        return jsonify(success=False, message="اطلاعات شارژ معتبر نیست."), 400
    with order_lock:
        error = fn.restock(body.get("name"), body.get("qty"))
        if error:
            return jsonify(success=False, message=error), 400
        storage.save_state()
        return jsonify(success=True, message="موجودی با موفقیت افزایش یافت.")


if __name__ == "__main__":
    # برای ارائهٔ محلی؛ حالت debug خاموش است تا اطلاعات ناخواسته بارگذاری مجدد نشوند.
    app.run(host="127.0.0.1", port=5000, debug=False)
