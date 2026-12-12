
# data.py
# اطلاعات و داده‌های اصلی کافه

titles = {
    "espresso": "اسپرسو", "latte": "لاته", "cappuccino": "کاپوچینو",
    "mocha": "موکا", "masala_tea": "چای ماسالا", "iced_latte": "آیس لاته",
    "lemonade": "لیموناد", "cheesecake": "چیزکیک", "brownie": "براونی"
}

menu = {
    "espresso": 60000,
    "latte": 95000,
    "cappuccino": 90000,
    "mocha": 105000,
    "masala_tea": 70000,
    "iced_latte": 100000,
    "lemonade": 75000,
    "cheesecake": 120000,
    "brownie": 85000
}

stock = {
    "espresso": 20,
    "latte": 15,
    "cappuccino": 12,
    "mocha": 8,
    "masala_tea": 10,
    "iced_latte": 10,
    "lemonade": 6,
    "cheesecake": 5,
    "brownie": 2
}

codes = {
    "CAFE10": 10,
    "NEW15": 15,
    "VIP20": 20
}

cold_drinks = ["iced_latte", "lemonade"]

categories = {
    "espresso": "گرم",
    "latte": "گرم",
    "cappuccino": "گرم",
    "mocha": "گرم",
    "masala_tea": "گرم",
    "iced_latte": "سرد",
    "lemonade": "سرد",
    "cheesecake": "کیک",
    "brownie": "کیک"
}

# آمار کل سوابق؛ گزارش هر روز از روی فاکتورهای همان تاریخ ساخته می‌شود.
sales = {}
revenue = 0
invoices = []

# اطلاعات مشتری‌ها
customers = []
visits = {}

# رمز مدیر
admin_password = "1234"

# میزهای مجاز
tables = (1, 2, 3, 4, 5, 6, 7, 8)

# پیشنهاد روز در شروع برنامه انتخاب و در فایل اطلاعات نگهداری می‌شود.
daily_lucky_pick = None
lucky_date = ""
