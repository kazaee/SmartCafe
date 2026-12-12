const loginPanel = document.getElementById("loginPanel");
const dashboard = document.getElementById("dashboard");
const message = document.getElementById("message");
const logoutButton = document.getElementById("logoutButton");
const dateInput = document.getElementById("reportDate");
let menu = [];

// تاریخ محلی؛ تبدیل UTC می‌تواند روز را نزدیک نیمه‌شب جابه‌جا کند.
const today = new Date();
dateInput.value = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function money(value) {
  return new Intl.NumberFormat("fa-IR").format(value) + " تومان";
}

function title(name) {
  const product = menu.find(item => item.name === name);
  return product ? product.title : name;
}

function showMessage(text, error = false) {
  message.textContent = text;
  message.classList.toggle("error", error);
}

function setLoggedIn(value) {
  loginPanel.hidden = value;
  dashboard.hidden = !value;
  logoutButton.hidden = !value;
}

async function api(url, body) {
  const options = {};
  if (body !== undefined) {
    options.method = "POST";
    options.headers = {"Content-Type": "application/json"};
    options.body = JSON.stringify(body);
  }
  const response = await fetch(url, options);
  const result = await response.json();
  if (!response.ok) {
    if (response.status === 401 && !url.endsWith("/login")) setLoggedIn(false);
    throw new Error(result.message || "درخواست ناموفق بود.");
  }
  return result;
}

function renderOrders(orders) {
  const container = document.getElementById("orders");
  if (!orders.length) {
    container.textContent = "در این تاریخ سفارشی ثبت نشده است.";
    return;
  }
  container.innerHTML = orders.map(order => `
    <details>
      <summary>شمارهٔ ${order.id} ـ ${escapeHtml(order.customer)} ـ میز ${order.table} ـ ${escapeHtml(order.time)} ـ ${money(order.final_total)}</summary>
      <div class="table-wrap"><table>
        <thead><tr><th>محصول</th><th>تعداد</th><th>قیمت واحد</th><th>جمع ردیف</th></tr></thead>
        <tbody>${order.items.map(item => `<tr>
          <td>${escapeHtml(item.title)} ${item.free ? "(هدیه)" : ""}</td>
          <td>${item.quantity}</td><td>${money(item.unit_price)}</td><td>${money(item.total)}</td>
        </tr>`).join("")}</tbody>
      </table></div>
      <p>جمع: ${money(order.subtotal)} | تخفیف اصلی (${order.discount_percent}٪): ${money(order.base_discount)} | تخفیف پیشنهاد روز: ${money(order.lucky_discount)}</p>
      <p>پرداخت نهایی: ${money(order.final_total)} ـ مراجعه: ${order.visit}</p>
      ${order.happy_hour ? "<p>ساعت خوش در قیمت واحد لحاظ شده است.</p>" : ""}
      ${order.new_discount_code ? `<p>کد خرید بعدی: ${escapeHtml(order.new_discount_code)}</p>` : ""}
    </details>`).join("");
}

function renderReport(report) {
  document.getElementById("summary").innerHTML = `
    <div class="card">درآمد تاریخ انتخابی<strong>${money(report.revenue)}</strong></div>
    <div class="card">تعداد فاکتور<strong>${report.invoice_count}</strong></div>
    <div class="card">میانگین فاکتور<strong>${money(report.average)}</strong></div>
    <div class="card">پرفروش‌ترین<strong>${report.best_seller ? escapeHtml(title(report.best_seller)) : "بدون فروش"}</strong></div>`;
  const names = values => values.length ? values.map(name => escapeHtml(title(name))).join("، ") : "ندارد";
  document.getElementById("report").innerHTML = `
    <div class="report-grid"><div>
      <h3>سه محصول پرفروش</h3>
      <ol>${report.top_three.map(([name, qty]) => `<li>${escapeHtml(title(name))}: ${qty} عدد</li>`).join("") || "<li>بدون فروش</li>"}</ol>
      <p>بدون فروش: ${names(report.never_sold)}</p>
      <p class="low">موجودی فعلی کمتر از ۳: ${names(report.low_stock)}</p>
      ${report.low_stock.length ? "<p>برای فردا سفارش بده!</p>" : ""}
    </div><div>
      <h3>تعداد فروش هر دسته، شامل هدیه</h3>
      ${Object.entries(report.category_sales).map(([name, qty]) => `<p>${escapeHtml(name)}: ${qty} عدد</p>`).join("")}
      <p>تعداد سفارش‌های میز ۵: ${report.table_five_count}</p>
      <p>اولین مشتری میز ۵: ${escapeHtml(report.first_table_five || "ندارد")}</p>
      <p>نام‌های بدون تکرار: ${report.unique_names.map(escapeHtml).join("، ") || "ندارد"}</p>
    </div></div>`;
}

async function loadDashboard() {
  const result = await api(`/api/admin/dashboard?date=${encodeURIComponent(dateInput.value)}`);
  menu = result.menu;
  setLoggedIn(true);
  const select = document.getElementById("product");
  const previous = select.value;
  select.innerHTML = menu.map(item => `<option value="${escapeHtml(item.name)}">${escapeHtml(item.title)}</option>`).join("");
  if (menu.some(item => item.name === previous)) select.value = previous;
  document.getElementById("stockRows").innerHTML = menu.map(item => `<tr>
    <td>${escapeHtml(item.title)}</td><td>${escapeHtml(item.category)}</td><td>${money(item.price)}</td>
    <td class="${item.stock < 3 ? "low" : ""}">${item.stock}</td><td>${result.report.sales[item.name] || 0}</td>
  </tr>`).join("");
  renderOrders(result.orders);
  renderReport(result.report);
  document.getElementById("updatedAt").textContent = "آخرین دریافت: " + new Date().toLocaleTimeString("fa-IR");
}

document.getElementById("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  try {
    await api("/api/admin/login", {password: document.getElementById("password").value});
    document.getElementById("password").value = "";
    await loadDashboard();
    showMessage("ورود موفق بود.");
  } catch (error) { showMessage(error.message, true); }
  finally { button.disabled = false; }
});

logoutButton.addEventListener("click", async () => {
  try {
    await api("/api/admin/logout", {});
    setLoggedIn(false);
    document.getElementById("orders").replaceChildren();
    showMessage("از حساب مدیر خارج شدید.");
  } catch (error) { showMessage(error.message, true); }
});

document.getElementById("refreshButton").addEventListener("click", async () => {
  try { await loadDashboard(); showMessage("اطلاعات به‌روز شد."); }
  catch (error) { showMessage(error.message, true); }
});

document.getElementById("restockForm").addEventListener("submit", async event => {
  event.preventDefault();
  const button = event.currentTarget.querySelector("button");
  button.disabled = true;
  try {
    await api("/api/admin/restock", {
      name: document.getElementById("product").value,
      qty: Number(document.getElementById("quantity").value)
    });
    document.getElementById("quantity").value = "";
    await loadDashboard();
    showMessage("موجودی افزایش یافت.");
  } catch (error) { showMessage(error.message, true); }
  finally { button.disabled = false; }
});

loadDashboard().catch(error => {
  setLoggedIn(false);
  if (error.message !== "ابتدا وارد حساب مدیر شوید.") showMessage(error.message, true);
});
