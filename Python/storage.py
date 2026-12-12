"""ذخیرهٔ ساده در JSON؛ بدون دیتابیس و کتابخانهٔ اضافه."""

import json
import random
from datetime import datetime
from pathlib import Path

import data

STATE_FILE = Path(__file__).resolve().parent / "cafe_state.json"
STATE_KEYS = (
    "stock", "codes", "sales", "revenue", "invoices", "customers",
    "visits", "daily_lucky_pick", "lucky_date"
)


def load_state():
    if STATE_FILE.exists():
        # فایل خراب عمداً نادیده گرفته نمی‌شود تا سوابق قبلی پاک نشوند.
        state = json.loads(STATE_FILE.read_text(encoding="utf-8"))
        for key in STATE_KEYS:
            setattr(data, key, state[key])
        # JSON تاپل را به آرایه تبدیل می‌کند؛ دوباره تاپل می‌سازیم.
        data.customers = [tuple(customer) for customer in data.customers]
    refresh_daily_pick()


def refresh_daily_pick():
    today = datetime.now().strftime("%Y-%m-%d")
    if data.lucky_date != today:
        data.daily_lucky_pick = random.choice(list(data.menu))
        data.lucky_date = today
        save_state()


def save_state():
    state = {}
    for key in STATE_KEYS:
        state[key] = getattr(data, key)
    text = json.dumps(state, ensure_ascii=False, indent=2)
    # ابتدا فایل موقت نوشته می‌شود تا ذخیرهٔ نیمه‌کاره جای فایل اصلی ننشیند.
    temporary = STATE_FILE.with_suffix(".tmp")
    temporary.write_text(text, encoding="utf-8")
    temporary.replace(STATE_FILE)
