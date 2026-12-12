
// منو فقط از پایتون دریافت می‌شود؛ قیمت و موجودی تکراری نداریم.
let products = [];

let cart = [];
let activeCategory = "all";

const productGrid = document.getElementById("productGrid");
const categoryList = document.getElementById("categoryList");
const searchInput = document.getElementById("searchInput");

const cartDrawer = document.getElementById("cartDrawer");
const cartOverlay = document.getElementById("cartOverlay");
const cartItems = document.getElementById("cartItems");
const cartCount = document.getElementById("cartCount");
const cartTotal = document.getElementById("cartTotal");

function formatPrice(price) {
  return new Intl.NumberFormat("fa-IR").format(price) + " تومان";
}

// متن‌های سرور و مشتری به عنوان HTML اجرا نمی‌شوند.
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));
}

function renderProducts() {
  const search = searchInput.value.trim().toLowerCase();

  const filtered = products.filter(product => {
    const matchesCategory =
      activeCategory === "all" ||
      product.category === activeCategory;

    const matchesSearch =
      product.name.toLowerCase().includes(search) ||
      product.description.toLowerCase().includes(search);

    return matchesCategory && matchesSearch;
  });

  if (!filtered.length) {
    productGrid.innerHTML =
      '<div class="no-products">محصولی با این مشخصات پیدا نشد!</div>';
    return;
  }

  productGrid.innerHTML = filtered.map((product, index) => `
    <article class="product-card" style="animation-delay:${index * 0.06}s">
      <div class="product-image">
        <span class="product-emoji">${product.emoji}</span>
        ${product.tag ? `<span class="product-tag">${product.tag}</span>` : ""}
      </div>

      <div class="product-info">
        <h3>${escapeHtml(product.name)}</h3>
        <p>${product.description}</p>
        <p>موجودی: ${product.stock} عدد</p>

        <div class="product-bottom">
          <span class="product-price">${formatPrice(product.price)}</span>
          <button class="add-button" data-add="${product.id}" ${product.stock <= 0 ? "disabled" : ""} aria-label="افزودن محصول">+</button>
        </div>
      </div>
    </article>
  `).join("");
}

function addToCart(productId) {
  const product = products.find(item => item.id === productId);
  if (!product) return;

  const existing = cart.find(item => item.id === productId);

  if ((existing ? existing.quantity : 0) >= product.stock) {
    showToast("موجودی این محصول کافی نیست");
    return;
  }

  if (existing) {
    existing.quantity++;
  } else {
    cart.push({ ...product, quantity: 1 });
  }

  updateCart();
  showToast(`${product.name} به سبد خرید اضافه شد`);
}

function changeQuantity(productId, amount) {
  const item = cart.find(product => product.id === productId);
  if (!item) return;

  if (amount > 0 && item.quantity >= item.stock) {
    showToast("موجودی این محصول کافی نیست");
    return;
  }

  item.quantity += amount;

  if (item.quantity <= 0) {
    cart = cart.filter(product => product.id !== productId);
  }

  updateCart();
}

function updateCart() {
  const totalQuantity = cart.reduce(
    (sum, item) => sum + item.quantity, 0
  );

  const totalPrice = cart.reduce(
    (sum, item) => sum + item.price * item.quantity, 0
  );

  cartCount.textContent = new Intl.NumberFormat("fa-IR").format(totalQuantity);
  cartTotal.textContent = formatPrice(totalPrice);

  if (!cart.length) {
    cartItems.innerHTML = `
      <div class="empty-cart">
        <span>🛍️</span>
        <h4>سبدت هنوز خالیه!</h4>
        <p>یه چیز خوشمزه انتخاب کن.</p>
      </div>
    `;
    return;
  }

  cartItems.innerHTML = cart.map(item => `
    <div class="cart-item">
      <div class="cart-item-info">
        <h4>${escapeHtml(item.name)}</h4>
        <p>${formatPrice(item.price * item.quantity)}</p>
      </div>

      <div class="quantity-control">
        <button data-change="${item.id}" data-amount="-1" aria-label="کم کردن">−</button>
        <span>${new Intl.NumberFormat("fa-IR").format(item.quantity)}</span>
        <button data-change="${item.id}" data-amount="1" aria-label="زیاد کردن">+</button>
      </div>
    </div>
  `).join("");
}

function openCart() {
  cartDrawer.classList.add("open");
  cartOverlay.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeCart() {
  cartDrawer.classList.remove("open");
  cartOverlay.classList.remove("open");
  document.body.style.overflow = "";
}

let toastTimeout;

function showToast(message) {
  const toast = document.getElementById("toast");

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

categoryList.addEventListener("click", event => {
  const button = event.target.closest("[data-category]");
  if (!button) return;

  activeCategory = button.dataset.category;

  document.querySelectorAll(".category-chip").forEach(chip => {
    chip.classList.toggle("active", chip === button);
  });

  renderProducts();
});

productGrid.addEventListener("click", event => {
  const button = event.target.closest("[data-add]");
  if (!button) return;

  addToCart(Number(button.dataset.add));
});

cartItems.addEventListener("click", event => {
  const button = event.target.closest("[data-change]");
  if (!button) return;

  changeQuantity(
    Number(button.dataset.change),
    Number(button.dataset.amount)
  );
});

searchInput.addEventListener("input", renderProducts);

document.getElementById("openCart").addEventListener("click", openCart);
document.getElementById("closeCart").addEventListener("click", closeCart);


// =====================================
// CHECKOUT MODAL
// =====================================

const checkoutModal = document.createElement("div");
let checkoutFinished = false;

checkoutModal.className = "checkout-modal";
checkoutModal.setAttribute("role", "dialog");
checkoutModal.setAttribute("aria-label", "تکمیل سفارش و فاکتور");

checkoutModal.innerHTML = `
  <div class="checkout-box">

    <div class="checkout-header">
      <div>
        <span>MOOD CAFÉ</span>
        <h2>تکمیل سفارش</h2>
      </div>
      <button class="checkout-close" type="button">×</button>
    </div>

    <form id="checkoutForm">

      <div class="checkout-field">
        <label for="customerName">نام شما</label>
        <input
          type="text"
          id="customerName"
          placeholder="نام خود را وارد کنید"
          required
        >
      </div>

      <div class="checkout-field">
        <label for="tableNumber">شماره میز</label>
        <select id="tableNumber" required>
          <option value="">انتخاب میز</option>
          ${[1,2,3,4,5,6,7,8].map(n =>
            `<option value="${n}">میز ${n}</option>`
          ).join("")}
        </select>
      </div>

      <div class="checkout-field">
        <label for="discountCode">کد تخفیف (اختیاری)</label>
        <input
          type="text"
          id="discountCode"
          placeholder="کد تخفیف"
        >
      </div>

      <div class="checkout-summary">
          <span>جمع قبل از تخفیف؛ مبلغ قطعی در فاکتور</span>
        <strong id="checkoutTotal"></strong>
      </div>

      <button class="checkout-submit" type="submit">
        تأیید و ثبت سفارش
      </button>

      <div class="checkout-message" id="checkoutMessage"></div>

    </form>
  </div>
`;

document.body.appendChild(checkoutModal);


// باز کردن پنجره ثبت سفارش
function openCheckoutModal() {
  document.getElementById("checkoutTotal").textContent =
    formatPrice(
      cart.reduce((sum, item) => sum + item.price * item.quantity, 0)
    );

  document.getElementById("checkoutMessage").textContent = "";

  checkoutModal.classList.add("show");
}


// بستن پنجره ثبت سفارش
function closeCheckoutModal() {
  checkoutModal.classList.remove("show");
  if (checkoutFinished) location.reload();
}


checkoutModal.querySelector(".checkout-close")
  .addEventListener("click", closeCheckoutModal);


checkoutModal.addEventListener("click", event => {
  if (event.target === checkoutModal) {
    closeCheckoutModal();
  }
});


// =====================================
// CHECKOUT BUTTON
// =====================================

document.getElementById("checkoutButton").addEventListener("click", () => {
  if (!cart.length) {
    showToast("سبد خریدت خالیه!");
    return;
  }

  openCheckoutModal();
});


// =====================================
// SUBMIT ORDER
// =====================================

document.getElementById("checkoutForm").addEventListener("submit", async event => {
  event.preventDefault();

  const customerName =
    document.getElementById("customerName").value.trim();

  const tableNumber =
    Number(document.getElementById("tableNumber").value);

  const code =
    document.getElementById("discountCode").value.trim();

  const message =
    document.getElementById("checkoutMessage");

  const button =
    event.currentTarget.querySelector(".checkout-submit");

  if (!customerName || !tableNumber) {
    message.textContent = "لطفاً اطلاعات مشتری را کامل کنید.";
    return;
  }

  // بررسی وجود شناسه بک‌اند برای همه محصولات
  if (cart.some(item => !item.backendName)) {
    message.textContent = "یکی از محصولات به منوی سرور متصل نیست.";
    return;
  }

  const items = cart.map(item => ({
    name: item.backendName,
    qty: item.quantity
  }));

  button.disabled = true;
  button.textContent = "در حال ثبت سفارش...";
  message.textContent = "";

  try {
    const response = await fetch("/api/orders", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        customer_name: customerName,
        table: tableNumber,
        items: items,
        code: code
      })
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(result.message || "ثبت سفارش ناموفق بود");
    }

    const invoice = result.invoice || {};

    cart = [];
    updateCart();
    closeCart();

    // نمایش فاکتور موفقیت
    checkoutFinished = true;
    checkoutModal.querySelector(".checkout-box").innerHTML = `
      <div class="checkout-success">

        <div class="success-icon">🎉</div>

        <h2>سفارش ثبت شد!</h2>

        <p>
          ممنون از انتخاب MOOD CAFÉ
        </p>

        <p>فاکتور شمارهٔ ${invoice.id} ـ ${escapeHtml(invoice.date)}، ${escapeHtml(invoice.time)}</p>
        <div class="invoice-lines">
          ${(invoice.items || []).map(item => `
            <p>${escapeHtml(item.title)} × ${item.quantity}
            <strong>${item.free ? "هدیه" : formatPrice(item.total)}</strong></p>
          `).join("")}
        </div>
        <p>جمع: ${formatPrice(invoice.subtotal)}</p>
        <p>تخفیف اصلی (${invoice.discount_percent}٪): ${formatPrice(invoice.base_discount)}</p>
        <p>تخفیف پیشنهاد روز: ${formatPrice(invoice.lucky_discount)}</p>
        <p>${invoice.happy_hour ? "۲۰٪ تخفیف ساعت خوش در قیمت نوشیدنی سرد لحاظ شده است." : ""}</p>
        <p>ردیف‌ها: ${invoice.rows} ـ تعداد محصولات خریداری‌شده: ${invoice.total_items}</p>
        <p>نام‌های مرتب‌شده: ${(invoice.sorted_names || []).map(escapeHtml).join("، ")}</p>
        <div class="checkout-summary">
          <span>مبلغ نهایی</span>
          <strong>${formatPrice(invoice.final_total ?? 0)}</strong>
        </div>

        <p>
          مشتری: ${escapeHtml(customerName)}<br>
          شماره میز: ${tableNumber}
        </p>
        <p>مراجعهٔ ثبت‌شدهٔ شما: ${invoice.visit}</p>
        ${invoice.visit % 10 === 0 && !invoice.free_item ? "<p>در این مراجعهٔ دهم، نوشیدنی سرد اضافه برای هدیه موجود نبود.</p>" : ""}
        ${invoice.new_discount_code ? `<p>کد ۱۰٪ خرید بعدی: <strong>${escapeHtml(invoice.new_discount_code)}</strong></p>` : ""}

        <button class="checkout-submit" id="finishCheckout">
          بازگشت به منو
        </button>

      </div>
    `;

    checkoutModal.classList.add("show");

    document.getElementById("finishCheckout")
      .addEventListener("click", () => {
        closeCheckoutModal();
      });

  } catch (error) {
    console.error("Checkout error:", error);
    message.textContent = error.message || "خطا در ثبت سفارش";

  } finally {
    if (button.isConnected) {
      button.disabled = false;
      button.textContent = "تأیید و ثبت سفارش";
    }
  }
});

cartOverlay.addEventListener("click", closeCart);



document.getElementById("mobileMenu").addEventListener("click", () => {
  document.querySelector(".nav-links").classList.toggle("show");
});

document.querySelectorAll(".nav-links a").forEach(link => {
  link.addEventListener("click", () => {
    document.querySelector(".nav-links").classList.remove("show");
  });
});

document.addEventListener("keydown", event => {
  if (event.key === "Escape") {
    closeCart();
    closeCheckoutModal();
  }
});




async function loadMenuFromBackend() {
  try {
    const response = await fetch("/api/menu");

    if (!response.ok) {
      throw new Error("خطا در دریافت منو");
    }

    const result = await response.json();

    if (!result.success) {
      throw new Error("دریافت منو ناموفق بود");
    }

    const categoryNames = {"گرم": "coffee", "سرد": "cold", "کیک": "cake"};
    products = result.menu.map((item, index) => ({
      id: index + 1,
      backendName: item.name,
      name: item.title,
      category: categoryNames[item.category],
      description: item.category === "کیک" ? "کیک و دسر کافه" : "تازه و خوش‌طعم",
      price: item.price,
      stock: item.stock,
      emoji: item.category === "کیک" ? "🍰" : item.category === "سرد" ? "🧋" : "☕",
      tag: item.name === result.lucky_pick ? "پیشنهاد روز؛ ۱۰٪ اضافه" : ""
    }));
    const lucky = products.find(product => product.backendName === result.lucky_pick);
    document.getElementById("dailyOffer").textContent =
      `پیشنهاد امروز: ${lucky ? lucky.name : "—"} با ۱۰٪ تخفیف اضافه.` +
      (result.happy_hour ? " ساعت خوش فعال است: نوشیدنی سرد ۲۰٪ ارزان‌تر." : " ساعت خوش: ۱۴ تا قبل از ۱۶.");

    renderProducts();
    updateCart();

  } catch (error) {
    console.error("Backend connection error:", error);
    products = [];
    productGrid.textContent = "دریافت منو ناموفق بود. برنامه را با py api.py اجرا و صفحه را تازه کنید.";
    showToast("ارتباط با سرور برقرار نشد");
  }
}

loadMenuFromBackend();



productGrid.textContent = "در حال دریافت منو...";
updateCart();


