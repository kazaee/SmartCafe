"""گزارش روز انتخاب‌شده برای پنل مدیر؛ بدون ورودی و خروجی ترمینالی."""

import data


def daily_report(day):
    invoices = []
    for invoice in data.invoices:
        if invoice["date"] == day:
            invoices.append(invoice)

    revenue = 0
    sales = {}
    tables = []
    names = []
    for invoice in invoices:
        revenue += invoice["final_total"]
        tables.append(invoice["table"])
        names.append(invoice["customer"])
        for item in invoice["items"]:
            name = item["name"]
            sales[name] = sales.get(name, 0) + item["quantity"]

    average = 0
    if invoices:
        average = round(revenue / len(invoices))
    best_seller = None
    if sales:
        best_seller = max(sales, key=sales.get)
    top_three = sorted(sales.items(), key=lambda item: item[1], reverse=True)[:3]
    never_sold = [name for name in data.menu if sales.get(name, 0) == 0]
    low_stock = [name for name, qty in data.stock.items() if qty < 3]
    category_sales = {"گرم": 0, "سرد": 0, "کیک": 0}
    for name, qty in sales.items():
        category_sales[data.categories[name]] += qty

    first_table_five = None
    if 5 in tables:
        first_table_five = names[tables.index(5)]
    return {
        "date": day, "revenue": revenue,
        "invoice_count": len(invoices), "average": average,
        "sales": sales, "best_seller": best_seller,
        "top_three": top_three, "never_sold": never_sold,
        "low_stock": low_stock, "category_sales": category_sales,
        "table_five_count": tables.count(5),
        "first_table_five": first_table_five,
        "unique_names": sorted(set(names))
    }
