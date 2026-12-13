/* سایت مطالعهٔ مستقل؛ هیچ درخواست سفارشی به کافه ارسال نمی‌کند. */
(() => {
  "use strict";
  const content = window.CAFE_LEARN;
  const main = document.getElementById("main");
  if (!content) {
    main.innerHTML = '<div class="panel"><h1>محتوای آموزش پیدا نشد</h1><p>فایل content.js باید کنار index.html باشد. تمام پوشهٔ Training را نگه دار.</p></div>';
    return;
  }
  const chapters = content.chapters;
  const functions = content.functions;
  const sources = content.sources;
  const storageKey = "smartcafe-learning-v1";
  let state = {completed: [], bookmarks: [], notes: {}, lastRoute: "chapter/0", theme: "light", font: 13, quizBest: 0};
  let storageAvailable = true;
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey) || "null");
    if (saved && typeof saved === "object" && !Array.isArray(saved)) {
      state.completed = Array.isArray(saved.completed) ? saved.completed.filter(id => Number.isInteger(id) && chapters[id]) : [];
      state.bookmarks = Array.isArray(saved.bookmarks) ? saved.bookmarks.filter(id => functions.some(fn => fn.id === id)) : [];
      state.notes = saved.notes && typeof saved.notes === "object" && !Array.isArray(saved.notes) ? saved.notes : {};
      state.lastRoute = typeof saved.lastRoute === "string" && /^chapter\/[0-6](\/section-\d+)?$/.test(saved.lastRoute) ? saved.lastRoute : "chapter/0";
      state.theme = saved.theme === "dark" ? "dark" : "light";
      state.font = [12, 13, 14, 15, 16, 17].includes(saved.font) ? saved.font : 13;
      state.quizBest = Number.isInteger(saved.quizBest) && saved.quizBest >= 0 && saved.quizBest <= 12 ? saved.quizBest : 0;
    }
  } catch (_) { storageAvailable = false; }
  let toastTimer;
  let scrollFrame = false;
  let quizIndex = 0;
  let quizAnswers = [];
  let activeFunction = null;

  const fa = number => new Intl.NumberFormat("fa-IR").format(number);
  const money = number => fa(number) + " تومان";
  const escape = value => String(value).replace(/[&<>"']/g, char => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[char]));
  const normalize = value => String(value).toLowerCase().replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[\u200c\u200e\u200f]/g, " ").replace(/\s+/g, " ");

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(state)); }
    catch (_) { storageAvailable = false; }
  }

  function toast(text) {
    const element = document.getElementById("toast");
    element.textContent = text;
    element.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.classList.remove("visible"), 2800);
  }

  function highlight(source, language = "python") {
    if (!["python", "javascript", "js", "json"].includes(language)) return escape(source);
    const pattern = /("""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|#[^\n]*|\/\/[^\n]*|\b(?:def|return|if|elif|else|for|in|not|and|or|import|from|as|with|while|try|except|class|None|True|False|const|let|function|async|await|throw|new|true|false|null)\b|\b\d+(?:\.\d+)?\b)/g;
    let result = "", last = 0;
    for (const match of source.matchAll(pattern)) {
      result += escape(source.slice(last, match.index));
      const token = match[0];
      const kind = token.startsWith("#") || token.startsWith("//") ? "comment" : /^["']/.test(token) ? "string" : /^\d/.test(token) ? "number" : "keyword";
      result += `<span class="tok-${kind}">${escape(token)}</span>`;
      last = match.index + token.length;
    }
    return result + escape(source.slice(last));
  }

  function titleBlock(title, subtitle, description = "") {
    return `<div class="page-heading"><div><div class="eyebrow">${escape(subtitle)}</div><h1>${escape(title)}</h1>${description ? `<p>${escape(description)}</p>` : ""}</div></div>`;
  }

  function updateNavigation() {
    const route = location.hash.slice(1) || "home";
    document.getElementById("chapterNav").innerHTML = chapters.map(chapter => {
      const done = state.completed.includes(chapter.id);
      return `<a href="#chapter/${chapter.id}" class="${route.startsWith(`chapter/${chapter.id}`) ? "active " : ""}${done ? "done" : ""}" ${route.startsWith(`chapter/${chapter.id}`) ? 'aria-current="page"' : ""}><span class="chapter-number">${done ? "✓" : fa(chapter.id + 1)}</span><span>${escape(chapter.title)}</span>${done ? '<span class="chapter-check">✓</span>' : ""}</a>`;
    }).join("");
    document.querySelectorAll("[data-nav]").forEach(link => {
      const active = route.split("/")[0] === link.dataset.nav;
      link.classList.toggle("active", active);
      if (active) link.setAttribute("aria-current", "page");
      else link.removeAttribute("aria-current");
    });
    const percent = Math.round(state.completed.length / chapters.length * 100);
    document.getElementById("progressText").textContent = fa(percent) + "٪";
    document.getElementById("progressBar").style.width = percent + "%";
    document.getElementById("progressCaption").textContent = `${fa(state.completed.length)} از ${fa(chapters.length)} فصل را مطالعه کرده‌ای.`;
    document.getElementById("functionCount").textContent = fa(functions.length);
  }

  function lessonCard(chapter) {
    const done = state.completed.includes(chapter.id);
    return `<a class="lesson-card" href="#chapter/${chapter.id}"><div class="card-top"><span class="lesson-icon">${escape(chapter.icon)}</span><span class="lesson-meta">فصل ${fa(chapter.id + 1)} ${done ? " · خوانده‌شده ✓" : ""}</span></div><h3>${escape(chapter.title)}</h3><p>${escape(chapter.description)}</p><div class="card-bottom"><span>◷ ${fa(chapter.minutes)} دقیقه مطالعه</span><span class="tiny-tag">${escape(chapter.tag)}</span><span class="card-arrow">←</span></div></a>`;
  }

  function home() {
    const resumeId = Number(state.lastRoute.split("/")[1]) || 0;
    main.innerHTML = `
      <div class="page-heading"><div><div class="eyebrow">یک فنجان تمرکز، یک قدم جلوتر</div><h1>به کارگاه کافه‌کُد خوش آمدی<span style="color:var(--orange)">.</span></h1><p>ساختار و منطق پروژهٔ کافهٔ هوشمند را قدم‌به‌قدم یاد بگیر.</p></div><span class="date-chip">آموزش پروژه‌محور پایتون و وب</span></div>
      <section class="hero"><div class="hero-copy"><span class="pill"><span></span> از اولین مفهوم تا آخرین تابع</span><h2>یک پروژهٔ واقعی،<br><em>یک مسیر روشن برای یادگیری.</em></h2><p>کافهٔ هوشمند را از درون بشناس؛ با مثال واقعی، توضیح خط‌های کد و تمرین‌هایی که یادگیری را ماندگار می‌کنند.</p><div class="hero-actions"><a class="primary-button" href="#${escape(state.lastRoute)}">${state.completed.length || resumeId ? "ادامهٔ یادگیری" : "شروع مسیر یادگیری"}<span>←</span></a><a href="#functions" class="text-link">اول یک نگاه به کدها ↙</a></div></div><div class="hero-visual" aria-label="نمونهٔ محاسبهٔ تخفیف در پایتون"><div class="mini-editor"><div class="editor-top"><span>functions.py</span><span class="editor-dots"><i></i><i></i><i></i></span></div><pre><span class="kw">def</span> apply_discount(total, percent=<span class="num">0</span>):
    <span class="kw">return</span> total - total * percent // <span class="num">100</span>

pay = apply_discount(<span class="num">310000</span>, <span class="num">15</span>)
<span class="kw">print</span>(pay)</pre><div class="editor-result">OUTPUT <strong>263,500 ✓</strong></div></div><div class="floating-note"><span>✦</span> هر خط، یک دلیل دارد.</div></div></section>
      <div class="stats-strip"><div class="stat-card"><span class="stat-icon">▤</span><div><strong>${fa(chapters.length)} فصل</strong><p>مرتب و مرحله‌به‌مرحله</p></div></div><div class="stat-card"><span class="stat-icon">ƒ</span><div><strong>${fa(functions.length)} تابع</strong><p>با کد و توضیح خط‌ها</p></div></div><div class="stat-card"><span class="stat-icon">◷</span><div><strong>${fa(chapters.reduce((sum,c) => sum + c.minutes, 0))} دقیقه</strong><p>مطالعهٔ پیشنهادی کامل</p></div></div><div class="stat-card"><span class="stat-icon">✓</span><div><strong>${fa(QUIZ.length)} پرسش</strong><p>برای سنجیدن فهم واقعی</p></div></div></div>
      <div class="section-heading"><div><h2>مسیر یادگیری تو</h2><p>به‌ترتیب جلو برو؛ هر فصل، قطعهٔ بعدی پازل را روشن می‌کند.</p></div><a class="text-link" href="#chapter/0">نقشهٔ کامل مسیر ←</a></div>
      <div class="home-grid"><section class="lesson-grid" aria-label="فصل‌ها">${chapters.map(lessonCard).join("")}</section><aside class="home-aside"><section class="study-panel"><div class="mini-label">یادگیری به سبک پروژه‌محور</div><h3>از کجا شروع کنم؟</h3><p>با این سه قدم، ارتباط مفاهیم و کدها را در عمل ببین.</p><ol class="study-steps"><li><span>۱</span>مسیر سفارش را بفهم<small>فصل ۳</small></li><li><span>۲</span>با کدها تمرین کن<small>کالبدشکافی</small></li><li><span>۳</span>نتیجه را آزمایش کن<small>فصل ۵</small></li></ol><a class="secondary-button" href="#chapter/4">شروع تمرین عملی <span>←</span></a></section><section class="quote-panel"><div class="quote-mark">“</div><p>یادگیری وقتی عمیق می‌شود که بتوانی ورودی را تغییر بدهی و دلیل تغییر خروجی را بفهمی.</p><small>از خواندن کد تا تجربهٔ عملی</small></section></aside></div>
      <div class="journey"><span class="journey-label">داستان یک سفارش</span><a class="node" href="#chapter/6">مرورگر</a><span class="connector">←</span><a class="node accent" href="#functions/api.create_order">api.py</a><span class="connector">←</span><a class="node" href="#functions/functions.create_invoice">functions.py</a><span class="connector">←</span><a class="node" href="#functions/storage.save_state">JSON</a><span class="connector">←</span><span class="node">فاکتور</span></div>`;
    if (!storageAvailable) main.insertAdjacentHTML("afterbegin", '<div class="warning-box">مرورگر اجازهٔ ذخیرهٔ محلی نداده است؛ مطالعه کار می‌کند، ولی پیشرفت و یادداشت ممکن است پس از بستن صفحه باقی نمانند.</div>');
  }

  function chapterView(id, anchor) {
    const chapter = chapters[id];
    if (!chapter) return notFound();
    const done = state.completed.includes(id);
    state.lastRoute = `chapter/${id}${anchor ? "/" + anchor : ""}`;
    save();
    main.innerHTML = `
      <div class="reading-bar" aria-hidden="true"><span id="readingProgress"></span></div>
      <div class="reader-layout">
        <article class="reader-card">
          <header class="reader-header">
            <div class="eyebrow">فصل ${fa(id + 1)} از ${fa(chapters.length)} · ${escape(chapter.subtitle)}</div>
            <h1>${escape(chapter.title)}</h1>
            <div class="reader-meta"><span>◷ حدود ${fa(chapter.minutes)} دقیقه</span><span>${escape(chapter.file)}</span><span>${done ? "✓ مطالعه‌شده" : "مسیر یادگیری شخصی تو"}</span></div>
            <div class="reader-tools">
              <button data-action="font-down" aria-label="کوچک‌کردن متن">A−</button>
              <button data-action="font-up" aria-label="بزرگ‌کردن متن">A+</button>
              <button data-action="focus">حالت تمرکز</button>
              <button data-action="print">چاپ / ذخیره PDF</button>
              <a class="text-link" href="#functions">توضیح خط‌به‌خط توابع ←</a>
            </div>
          </header>
          <div class="reader-body" id="readerBody">${chapter.html}</div>
          <div class="reader-end">
            <label class="notes-label" for="chapterNote">با زبان خودت بنویس: مهم‌ترین نکتهٔ این فصل چه بود؟</label>
            <textarea class="notes-field" id="chapterNote" data-note="${id}" placeholder="یادداشت خودت را اینجا بنویس…">${escape(typeof state.notes[id] === "string" ? state.notes[id] : "")}</textarea>
            <p class="note-caption">یادداشت در همین مرورگر ذخیره می‌شود؛ به سرور ارسال نمی‌شود.</p>
            <button class="primary-button" data-complete="${id}">${done ? "✓ این فصل را خوانده‌ام (لغو علامت)" : "این فصل را فهمیدم؛ علامت بزن ✓"}</button>
            <nav class="chapter-navigation" aria-label="فصل قبلی و بعدی">
              ${id > 0 ? `<a href="#chapter/${id - 1}">→ ${escape(chapters[id - 1].title)}</a>` : '<a href="#home">→ میز مطالعه</a>'}
              ${id < chapters.length - 1 ? `<a href="#chapter/${id + 1}">${escape(chapters[id + 1].title)} ←</a>` : '<a href="#quiz">حالا خودت را بسنج ←</a>'}
            </nav>
          </div>
        </article>
        <aside class="toc"><div class="toc-title">در این فصل می‌خوانی</div>
          ${chapter.headings.filter(h => h.level === 2).map(h => `<a href="#chapter/${id}/${h.id}" data-section="${h.id}">${escape(h.title)}</a>`).join("")}
          <div class="toc-note">فهمیدن یعنی بتوانی بدون نگاه‌کردن به متن، یک مثال برایش بزنی.</div>
        </aside>
      </div>`;
    main.querySelectorAll("pre code[data-language]").forEach(code => {
      code.innerHTML = highlight(code.textContent, code.dataset.language);
    });
    document.documentElement.style.setProperty("--reader-size", state.font + "px");
    if (anchor) requestAnimationFrame(() => document.getElementById(anchor)?.scrollIntoView());
  }

  function sourceCode(code, start, annotations, context) {
    return `<div class="code-block"><div class="code-caption"><span>PYTHON · ${start ? "L" + start : "SOURCE"}</span><button class="copy-button" data-copy-source="${escape(context)}">کپی کد</button></div><div class="source-lines" role="group" aria-label="کد پایتون؛ برای توضیح روی خط کلیک کن">${code.split("\n").map((line, index) => `<button class="source-line" data-line="${index}" data-context="${escape(context)}" aria-label="توضیح خط ${start + index}"><span class="line-number">${start + index}</span><code>${highlight(line)}</code></button>`).join("")}</div></div>`;
  }

  function functionsView(key) {
    const fileKey = sources.some(s => s.name === key) ? key : null;
    const fn = functions.find(item => item.id === key) || (!fileKey ? functions[0] : null);
    activeFunction = fn;
    const file = fileKey || fn.file;
    const source = sources.find(item => item.name === file);
    const filtered = functions.filter(item => item.file === file);
    main.innerHTML = `${titleBlock("کالبدشکافی کد", "هر خط، یک دلیل دارد", "کد واقعی پروژه را ببین؛ روی هر خط کلیک کن و مسئولیتش را به زبان ساده بخوان.")}
      <div class="filter-bar">${sources.map(item => `<a class="filter-button ${item.name === file ? "active" : ""}" href="#functions/${item.name}">${escape(item.name)}</a>`).join("")}</div>
      <div class="function-layout"><nav class="function-list" aria-label="توابع این فایل">${filtered.length ? filtered.map(item => `<button data-function="${item.id}" class="${fn?.id === item.id ? "active" : ""}">${escape(item.name)}<small>L${item.start}–${item.end}</small></button>`).join("") : '<div class="empty-state">این فایل تابع ندارد؛ داده‌های اولیهٔ کافه را تعریف می‌کند.</div>'}</nav>
      <section class="function-detail">${fn ? `
        <div class="eyebrow">${escape(fn.title)}</div>
        <h2 class="function-title">${escape(fn.name)}(${escape(fn.code.match(/def \w+\((.*)\):/)?.[1] || "")})</h2>
        <p class="function-description"><span class="mono">${escape(fn.file)} · L${fn.start}–${fn.end}</span> <button class="secondary-button bookmark-button ${state.bookmarks.includes(fn.id) ? "saved" : ""}" data-bookmark="${fn.id}">${state.bookmarks.includes(fn.id) ? "★ ذخیره‌شده برای مرور" : "☆ نگه‌دار برای مرور"}</button></p>
        <div class="function-contract"><div class="contract-box"><strong>ورودی</strong>${escape(fn.inputs)}</div><div class="contract-box"><strong>خروجی</strong>${escape(fn.outputs)}</div></div>
        <div class="warning-box">${fn.mutates ? "این تابع می‌تواند وضعیت حافظه، فایل یا نشست را تغییر بدهد؛ با تابع صرفاً محاسباتی اشتباه نگیر." : "این تابع دادهٔ مشترک کافه را تغییر نمی‌دهد؛ داده را می‌خواند، بررسی یا محاسبه می‌کند."}</div>
        <p class="code-hint">↓ روی هر خط بزن؛ توضیح همان خط زیر کد نشان داده می‌شود. کلید Tab و Enter هم کار می‌کنند.</p>
        ${sourceCode(fn.code, fn.start, fn.annotations, fn.id)}
        <div class="line-explanation" id="lineExplanation"><span class="line-label">یک خط را انتخاب کن</span><p>اول تصویر کلی تابع را بخوان، سپس خط‌های مهم را انتخاب کن. عبارت‌های چندخطی را با هم بخوان.</p></div>
        <div class="function-explanation"><h3>این تابع چه داستانی دارد؟</h3><ol>${fn.steps.map(step => `<li>${escape(step)}</li>`).join("")}</ol><div class="warning-box" style="margin-bottom:0"><strong>پرسش مفهومی:</strong> ${escape(fn.question)}</div></div>
      ` : `
        <div class="panel"><div class="eyebrow">داده‌ها، نه عملیات</div><h2>تمام اطلاعات اولیهٔ کافه</h2><p class="function-description">هر کلید انگلیسی بین قیمت، موجودی، عنوان و دسته مشترک است. رمز در نسخهٔ آموزشی ماسک شده و اطلاعات ورود خصوصی وارد آموزش نمی‌شود.</p>${sourceCode(source.code, 1, source.annotations, "file:" + file)}<div class="line-explanation" id="lineExplanation"><span class="line-label">توضیح داده‌ها</span><p>روی هر خط از فایل داده کلیک کن تا نقش آن را ببینی.</p></div></div>
      `}<details class="source-file-card"><summary>مشاهدهٔ کامل ${escape(file)} · نسخهٔ کد ${escape(source.hash)}</summary>${sourceCode(source.code, 1, source.annotations, "file:" + file)}</details></section></div>`;
  }

  const PRODUCTS = [
    {name:"espresso", title:"اسپرسو", price:60000, stock:20, cold:false},
    {name:"latte", title:"لاته", price:95000, stock:15, cold:false},
    {name:"cappuccino", title:"کاپوچینو", price:90000, stock:12, cold:false},
    {name:"mocha", title:"موکا", price:105000, stock:8, cold:false},
    {name:"masala_tea", title:"چای ماسالا", price:70000, stock:10, cold:false},
    {name:"iced_latte", title:"آیس لاته", price:100000, stock:10, cold:true},
    {name:"lemonade", title:"لیموناد", price:75000, stock:6, cold:true},
    {name:"cheesecake", title:"چیزکیک", price:120000, stock:5, cold:false},
    {name:"brownie", title:"براونی", price:85000, stock:2, cold:false}
  ];

  function labView() {
    const options = selected => PRODUCTS.map(product => `<option value="${product.name}" ${product.name === selected ? "selected" : ""}>${product.title} · ${money(product.price)}</option>`).join("");
    main.innerHTML = `${titleBlock("آزمایشگاه سفارش", "با عددها بازی کن، منطق را ببین", "خودت ورودی را عوض کن و ببین هر تابع دقیقاً چه نتیجه‌ای می‌سازد.")}<div class="lab-layout"><form class="panel" id="labForm"><h2>یک سفارش فرضی بساز</h2><p class="muted">بدون ثبت سفارش واقعی و بدون نیاز به سرور</p><div class="form-row"><div class="form-field"><label for="labProduct1">محصول اول</label><select id="labProduct1">${options("latte")}</select></div><div class="form-field"><label for="labQty1">تعداد اول</label><input id="labQty1" type="number" min="1" max="100" step="1" value="2" required></div></div><div class="form-row"><div class="form-field"><label for="labProduct2">محصول دوم</label><select id="labProduct2"><option value="none">بدون محصول دوم</option>${options("cheesecake")}</select></div><div class="form-field"><label for="labQty2">تعداد دوم</label><input id="labQty2" type="number" min="1" max="100" step="1" value="1" required></div></div><div class="form-row"><div class="form-field"><label for="labCode">کد تخفیف</label><select id="labCode"><option value="0">بدون کد</option><option value="10">CAFE10 · ۱۰٪</option><option value="15" selected>NEW15 · ۱۵٪</option><option value="20">VIP20 · ۲۰٪</option></select></div><div class="form-field"><label for="labHour">ساعت فرضی</label><input id="labHour" type="number" min="0" max="23" step="1" value="12" required></div></div><div class="form-row"><div class="form-field"><label for="labLucky">پیشنهاد روز فرضی</label><select id="labLucky"><option value="none">هیچ‌کدام از محصول‌های خرید</option>${options("none")}</select></div><div class="form-field"><label for="labVisit">شمارهٔ این مراجعه</label><input id="labVisit" type="number" min="1" max="1000" step="1" value="1" required></div></div><p class="simulation-note">این شبیه‌ساز آموزشی با JavaScript است؛ پایتون اجرا نمی‌کند. موجودی هر بار از مقدار اولیهٔ PDF شروع می‌شود و هیچ داده‌ای در کافه تغییر نمی‌کند.</p><button class="primary-button" type="submit">سفارش را مرحله‌به‌مرحله دنبال کن ←</button></form><section class="panel" id="labResult" aria-live="polite"></section></div>`;
    calculateLab();
  }

  function calculateLab() {
    const result = document.getElementById("labResult");
    const get = id => document.getElementById(id).value;
    const qty1 = Number(get("labQty1")), qty2 = Number(get("labQty2"));
    const hour = Number(get("labHour")), visit = Number(get("labVisit"));
    const hasSecond = get("labProduct2") !== "none";
    if (!Number.isInteger(qty1) || qty1 <= 0 || (hasSecond && (!Number.isInteger(qty2) || qty2 <= 0)) || !Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(visit) || visit < 1) {
      result.innerHTML = '<h2>ورودی نامعتبر</h2><div class="warning-box">تعداد و مراجعه باید صحیح و مثبت و ساعت بین صفر تا ۲۳ باشد. مثل پایتون، قبل از محاسبه اعتبارسنجی می‌کنیم.</div>';
      return;
    }
    const requested = {};
    requested[get("labProduct1")] = qty1;
    if (hasSecond) requested[get("labProduct2")] = (requested[get("labProduct2")] || 0) + qty2;
    const rows = Object.entries(requested).map(([name, qty]) => ({...PRODUCTS.find(p => p.name === name), qty}));
    const insufficient = rows.find(row => row.qty > row.stock);
    const step = (number, name, text) => `<div class="trace-step"><span class="trace-number">${fa(number)}</span><div><strong>${escape(name)}</strong><p>${escape(text)}</p></div></div>`;
    if (insufficient) {
      result.innerHTML = `<h2>سفارش قبل از ثبت رد شد</h2>${step(1,"build_order",rows.map(row => `${row.title} × ${fa(row.qty)}`).join("، "))}${step(2,"check_stock",`${insufficient.title}: درخواست ${fa(insufficient.qty)}، موجودی ${fa(insufficient.stock)}؛ موجودی کافی نیست.`)}<div class="warning-box">هیچ فاکتور، مراجعه یا تغییر موجودی ثبت نمی‌شود. کم‌کردن تعداد را امتحان کن.</div>`;
      return;
    }
    const happy = hour >= 14 && hour < 16;
    let subtotal = 0, luckyDiscount = 0;
    rows.forEach(row => {
      row.unit = happy && row.cold ? Math.floor(row.price * .8) : row.price;
      subtotal += row.unit * row.qty;
      if (row.name === get("labLucky")) luckyDiscount += Math.floor(row.unit * row.qty * .1);
    });
    const tier = subtotal > 200000 ? 10 : subtotal > 100000 ? 5 : 0;
    const code = Number(get("labCode"));
    const percent = Math.max(tier, code);
    const baseDiscount = Math.floor(subtotal * percent / 100);
    const final = Math.max(0, subtotal - baseDiscount - luckyDiscount);
    const available = PRODUCTS.filter(p => p.cold && p.stock - (requested[p.name] || 0) > 0);
    const gift = visit % 10 === 0 && available.length ? available : [];
    result.innerHTML = `<h2>رد پای سفارش در توابع</h2><p class="muted">هر مرحله، نتیجهٔ مرحلهٔ قبل را می‌گیرد.</p>${step(1,"build_order",rows.map(row => `${row.title} × ${fa(row.qty)}`).join("، ") + `؛ ${fa(rows.length)} ردیف تجمیع‌شده`)}${step(2,"get_unit_price → calculate_total",`${happy ? "ساعت خوش فعال؛ سردها ۲۰٪ ارزان‌تر." : "ساعت خوش غیرفعال است."} جمع: ${money(subtotal)}`)}${step(3,"get_discount_percent",`پلکانی ${fa(tier)}٪، کد ${fa(code)}٪؛ بزرگ‌تر = ${fa(percent)}٪`)}${step(4,"apply_discount",`تخفیف اصلی ${money(baseDiscount)}؛ مانده ${money(subtotal - baseDiscount)}`)}${step(5,"create_invoice · lucky_discount",`تخفیف اضافهٔ ردیف شانسی: ${money(luckyDiscount)}؛ مبنا قیمت پس از ساعت خوش است.`)}${step(6,"get_free_item",visit % 10 !== 0 ? `مراجعهٔ ${fa(visit)} مضرب ۱۰ نیست؛ هدیه ندارد.` : gift.length ? `در پایتون یکی به‌صورت تصادفی از ${gift.map(p => p.title).join("، ")} انتخاب می‌شود. فقط موجودی اضافه مجاز است.` : "مراجعهٔ دهم است ولی نوشیدنی سرد اضافه برای هدیه وجود ندارد.")}${step(7,"register_order → save_state",`${rows.map(row => `${row.title}: موجودی ${fa(row.stock)} → ${fa(row.stock - row.qty)}`).join("، ")}${gift.length ? "؛ موجودی یکی از هدیه‌های مجاز هم یک واحد کمتر می‌شود." : ""} ${final > 300000 ? "پرداخت بالای ۳۰۰ هزار: کد ۱۰٪ شش‌حرفی برای خرید بعدی ساخته می‌شود." : "پرداخت به حد دریافت کد جدید نرسیده است."}`)}<div class="invoice-total"><span>مبلغ نهاییِ این مثال</span><strong>${money(final)}</strong></div><p class="note-caption">هیچ‌کدام از تغییرهای این مثال واقعاً ذخیره نشده‌اند.</p>`;
  }

  const QUIZ = [
    {q:"سفارش ۳۱۰ هزار تومان است و کد NEW15 دارد. پیشنهاد شانسی هم نداریم. مبلغ پرداخت؟",o:["۲۳۲٬۵۰۰؛ جمع دو تخفیف", "۲۶۳٬۵۰۰؛ فقط ۱۵ درصد", "۲۷۹٬۰۰۰؛ فقط پلکانی", "۳۱۰٬۰۰۰؛ کد معتبر نیست"],a:1,e:"بین تخفیف پلکانی ۱۰ و کد ۱۵، max عدد ۱۵ را انتخاب می‌کند. ۳۱۰٬۰۰۰ منهای ۴۶٬۵۰۰ برابر ۲۶۳٬۵۰۰ است.",link:"functions/functions.get_discount_percent"},
    {q:"چرا قبل از کنترل موجودی، build_order اجرا می‌شود؟",o:["برای تغییر قیمت محصولات", "برای انتخاب هدیه", "برای تجمیع تعداد ردیف‌های تکراری", "برای ذخیرهٔ فایل"],a:2,e:"لاته ۲ و لاته ۳ باید با مجموع ۵ سنجیده شوند، نه دو کنترل جداگانه.",link:"functions/functions.build_order"},
    {q:"مبلغ دقیقاً ۲۰۰٬۰۰۰ تومان بدون کد، چند درصد پلکانی دارد؟",o:["صفر", "۵ درصد", "۱۰ درصد", "۱۵ درصد"],a:1,e:"شرط اول total > 200000 است؛ برابری آن را فعال نمی‌کند. شرط دوم > 100000 درست و درصد ۵ است.",link:"functions/functions.get_discount_percent"},
    {q:"create_invoice چه زمانی موجودی را کم می‌کند؟",o:["داخل حلقهٔ محصولات", "وقتی هدیه انتخاب می‌کند", "در پایان تابع", "هیچ‌وقت؛ register_order این کار را می‌کند"],a:3,e:"ساخت فاکتور از ثبت فروش جداست. create_invoice فقط دادهٔ محاسباتی می‌سازد.",link:"functions/functions.create_invoice"},
    {q:"در مراجعهٔ دهم یک آیس‌لاته مانده و مشتری همان را خریده است. آیا همان عدد هدیه هم می‌شود؟",o:["بله، مراجعهٔ دهم همیشه هدیه دارد", "خیر، موجودی باقی‌ماندهٔ آن صفر است", "بله، موجودی منفی مجاز است", "کل سفارش همیشه رد می‌شود"],a:1,e:"انتخاب هدیه بر پایهٔ stock - requested > 0 است. اگر نوشیدنی سرد دیگری اضافه باشد از آن انتخاب می‌شود؛ در غیر این صورت سفارش بدون هدیه ثبت می‌شود.",link:"functions/functions.get_free_item"},
    {q:"چرا برای تعداد از type(qty) is int استفاده شده است؟",o:["چون اعشار را خودکار گرد می‌کند", "چون رشته را عدد می‌کند", "برای اینکه True هم به‌عنوان عدد پذیرفته نشود", "برای سریع‌شدن JSON"],a:2,e:"bool در پایتون زیرنوع int است. بررسی نوع دقیق، علاوه بر رشته و اعشار، True را هم رد می‌کند.",link:"functions/functions.validate_order"},
    {q:"اگر هیچ فاکتوری در روز انتخابی نباشد، میانگین چه می‌شود؟",o:["خطای تقسیم بر صفر", "None", "درآمد کل روزهای قبل", "صفر"],a:3,e:"قبل از تقسیم، وجود فاکتور بررسی شده است؛ average از ابتدا صفر است.",link:"functions/reports.daily_report"},
    {q:"با خروج مدیر از پنل، چه اتفاقی می‌افتد؟",o:["تمام سفارش‌ها حذف می‌شوند", "فقط نشست همان مرورگر پاک می‌شود", "قیمت‌ها صفر می‌شوند", "فایل JSON حذف می‌شود"],a:1,e:"session.clear روی نشست عمل می‌کند، نه روی سوابق کافه.",link:"functions/api.logout"},
    {q:"پیشنهاد روز با بستن و اجرای دوباره در همان روز چه می‌شود؟",o:["همیشه تصادفی تازه می‌شود", "از JSON بازگردانده و حفظ می‌شود", "حذف می‌شود", "فقط اولین محصول منو می‌شود"],a:1,e:"lucky_date و daily_lucky_pick ذخیره می‌شوند؛ فقط تغییر تاریخ انتخاب جدید می‌سازد.",link:"functions/storage.refresh_daily_pick"},
    {q:"برای اجرای همین نسخه با Gunicorn چرا یک worker توصیه شده؟",o:["چون Flask اصلاً چند worker ندارد", "چون HTML فقط یک درخواست می‌پذیرد", "چون حافظه و قفل بین چند فرایند مشترک نیستند", "چون JSON فقط یک فاکتور می‌پذیرد"],a:2,e:"دادهٔ حافظه و threading.Lock برای همان فرایندند. چند worker می‌تواند موجودی و ذخیرهٔ فایل را ناهماهنگ کند.",link:"chapter/3"},
    {q:"آیس‌لاتهٔ شانسی در ساعت ۱۵ با کد VIP20؛ پرداخت یک عدد چقدر است؟",o:["۵۶٬۰۰۰", "۵۷٬۶۰۰", "۷۰٬۰۰۰", "۶۴٬۰۰۰"],a:0,e:"۱۰۰ هزار با ساعت خوش ۸۰ هزار می‌شود. تخفیف اصلی ۱۶ هزار و شانسی ۸ هزار است. ۸۰ − ۱۶ − ۸ = ۵۶ هزار.",link:"lab"},
    {q:"مرورگر فرم معتبر نشان می‌دهد؛ چرا پایتون دوباره اعتبارسنجی می‌کند؟",o:["برای تزئین کد", "چون JSON همیشه خراب است", "چون فقط اعداد فارسی مجازند", "چون درخواست می‌تواند مستقل از فرم یا دستکاری‌شده باشد"],a:3,e:"رابط کاربر مرجع امنیت و صحت نیست. کنترل نهایی نام، میز، محصول، تعداد و موجودی در سرور است.",link:"functions/functions.validate_order"}
  ];

  function quizView() {
    if (quizIndex >= QUIZ.length) {
      const score = quizAnswers.filter((answer, index) => answer === QUIZ[index].a).length;
      state.quizBest = Math.max(score, state.quizBest);
      save();
      main.innerHTML = `${titleBlock("نتیجهٔ خودآزمایی", "فهمت را بسنج، نه حافظه‌ات را")}<section class="panel quiz-card"><div class="score-circle">${fa(score)}/${fa(QUIZ.length)}</div><h2 style="text-align:center">${score >= 10 ? "خیلی خوب؛ حالا آموخته‌هایت را در عمل به کار بگیر." : "مسیر روشن است؛ چند بخش را دوباره مرور کن."}</h2><p class="muted">این تمرین فقط سنجش مفهومی است. توضیح کد با زبان خودت و اجرای واقعی را هم تمرین کن.</p>${QUIZ.map((q,i) => quizAnswers[i] !== q.a ? `<div class="saved-item"><span>${escape(q.q)}</span><a href="#${q.link}">مرور پاسخ ←</a></div>` : "").join("")}<div class="quiz-actions"><button class="secondary-button" data-action="restart-quiz">دوباره امتحان کن</button><a class="primary-button" href="#chapter/4">بریم سراغ تمرین عملی ←</a></div></section>`;
      return;
    }
    const question = QUIZ[quizIndex];
    const answer = quizAnswers[quizIndex];
    const answered = answer !== undefined;
    main.innerHTML = `${titleBlock("خودت را بسنج", "اگر می‌فهمی، می‌توانی توضیح بدهی", "۱۲ سؤال از منطق واقعی پروژه؛ پاسخ درست و دلیل آن را همان لحظه ببین.")}<section class="panel quiz-card"><div class="quiz-progress" aria-label="پیشرفت آزمون">${QUIZ.map((_,i) => `<i class="${i <= quizIndex ? "active" : ""}"></i>`).join("")}</div><div class="eyebrow">پرسش ${fa(quizIndex + 1)} از ${fa(QUIZ.length)}</div><h2>${escape(question.q)}</h2><div class="quiz-options">${question.o.map((option,i) => `<button class="quiz-option ${answered && i === question.a ? "correct" : answered && i === answer ? "incorrect" : ""}" data-answer="${i}" ${answered ? "disabled" : ""}>${fa(i + 1)}. ${escape(option)}</button>`).join("")}</div>${answered ? `<div class="quiz-feedback" aria-live="polite"><h3>${answer === question.a ? "✓ درست فهمیدی." : "این نکته را دوباره مرور کن."}</h3><p>${escape(question.e)}</p><a class="text-link" href="#${question.link}">رفتن به توضیح مربوط ←</a></div>` : ""}<div class="quiz-actions"><span>بهترین نتیجهٔ ذخیره‌شده: ${fa(state.quizBest)} از ${fa(QUIZ.length)}</span><button class="primary-button" data-action="next-question" ${!answered ? "disabled" : ""}>${quizIndex === QUIZ.length - 1 ? "نتیجهٔ نهایی" : "پرسش بعدی"} ←</button></div></section>`;
  }

  function reviewView() {
    const notes = Object.entries(state.notes).filter(([id,text]) => chapters[id] && typeof text === "string" && text.trim());
    main.innerHTML = `${titleBlock("مرور و یادداشت‌ها", "چیزهایی که می‌خواهی دوباره ببینی", "پیشرفت و یادداشت‌ها فقط در همین مرورگر ذخیره می‌شوند؛ از نکته‌های مهم خروجی بگیر.")}
      <div class="review-grid"><section class="panel"><h2>توابع نشان‌شده <span class="tiny-tag">${fa(state.bookmarks.length)}</span></h2>${state.bookmarks.length ? state.bookmarks.map(id => {const fn=functions.find(f=>f.id===id);return `<div class="saved-item"><div><a href="#functions/${id}">${escape(fn.name)}</a><p class="note-caption">${escape(fn.title)}</p></div><button data-bookmark="${id}" aria-label="حذف نشان ${escape(fn.name)}">×</button></div>`;}).join("") : '<div class="empty-state">در کالبدشکافی کد، کنار تابع روی «نگه‌دار برای مرور» بزن.</div>'}</section><section class="panel"><h2>یادداشت‌های خودت</h2>${notes.length ? notes.map(([id,text]) => `<div class="note-preview"><a class="text-link" href="#chapter/${id}">${escape(chapters[id].title)} ←</a><p style="margin:8px 0 0">${escape(text)}</p></div>`).join("") : '<div class="empty-state">پایین هر فصل یک جای مخصوص برای یادداشت تو هست.</div>'}</section></div>
      <div class="panel" style="margin-top:22px"><h2>جعبه‌ابزار مطالعه</h2><p class="muted">اگر داده‌های مرورگر را پاک کنی، یادداشت و پیشرفت هم پاک می‌شوند. خروجی متنی برای نگهداری یادداشت‌هاست، نه بازیابی خودکار پیشرفت.</p><div class="hero-actions"><button class="primary-button" data-action="export-notes">دانلود یادداشت‌های من ↓</button><button class="secondary-button" data-action="reset-progress">فقط علامت فصل‌ها را از نو شروع کن</button><a class="text-link" href="#chapter/4">چک‌لیست یادگیری ←</a></div></div>`;
  }

  function notFound() {
    main.innerHTML = '<div class="panel"><h1>این بخش پیدا نشد</h1><p>از فهرست کناری یک فصل یا تابع را انتخاب کن.</p><a class="primary-button" href="#home">بازگشت به میز مطالعه</a></div>';
  }

  function setSidebar(open) {
    document.getElementById("sidebar").classList.toggle("open", open);
    document.getElementById("mobileBackdrop").hidden = !open;
    document.getElementById("menuToggle").setAttribute("aria-expanded", String(open));
  }

  function route() {
    const parts = (location.hash.slice(1) || "home").split("/");
    setSidebar(false);
    activeFunction = null;
    const label = {home:"میز مطالعه",functions:"کالبدشکافی کد",lab:"آزمایشگاه سفارش",quiz:"خودآزمایی",review:"مرور و یادداشت‌ها"};
    document.getElementById("breadcrumb").textContent = parts[0] === "chapter" ? chapters[Number(parts[1])]?.title || "فصل" : label[parts[0]] || "آموزش";
    document.title = document.getElementById("breadcrumb").textContent + " | کافه‌کُد";
    if (parts[0] === "home") home();
    else if (parts[0] === "chapter" && /^\d+$/.test(parts[1] || "")) chapterView(Number(parts[1]), parts[2]);
    else if (parts[0] === "functions") functionsView(parts[1]);
    else if (parts[0] === "lab") labView();
    else if (parts[0] === "quiz") quizView();
    else if (parts[0] === "review") reviewView();
    else notFound();
    updateNavigation();
    if (!parts[2]) window.scrollTo({top:0,behavior:"instant"});
    updateReadingProgress();
  }

  function updateReadingProgress() {
    const progress = document.getElementById("readingProgress");
    const reader = document.getElementById("readerBody");
    if (!progress || !reader) return;
    const rect = reader.getBoundingClientRect();
    const total = Math.max(1, reader.offsetHeight - window.innerHeight + 130);
    const percent = Math.min(100, Math.max(0, (110 - rect.top) / total * 100));
    progress.style.width = percent + "%";
    let current;
    reader.querySelectorAll("h2").forEach(heading => {if (heading.getBoundingClientRect().top < 170) current=heading.id;});
    document.querySelectorAll("[data-section]").forEach(link => link.classList.toggle("active",link.dataset.section === current));
  }

  const dialog = document.getElementById("searchDialog");
  const searchInput = document.getElementById("searchInput");

  function openSearch() {
    if (!dialog.open) dialog.showModal();
    searchInput.focus();
  }

  function search() {
    const query = normalize(searchInput.value.trim());
    const results = document.getElementById("searchResults");
    if (!query) { results.innerHTML = "<p>در فصل‌ها و تمام توابع پایتون جست‌وجو کن.</p>"; return; }
    const words = query.split(" ").filter(Boolean);
    const matches = [];
    chapters.forEach(chapter => {
      if (words.every(word => normalize(chapter.text + " " + chapter.title).includes(word))) {
        const lines = chapter.text.split("\n").filter(line => !line.startsWith("```") && line.trim());
        const preview = lines.find(line => words.some(word => normalize(line).includes(word))) || chapter.description;
        matches.push({title:chapter.title,preview:preview.replace(/[#*`]/g, "").slice(0,160),label:"فصل آموزشی",url:`chapter/${chapter.id}`});
      }
    });
    functions.forEach(fn => {
      const all = [fn.name,fn.title,fn.code,...fn.steps].join(" ");
      if (words.every(word => normalize(all).includes(word))) matches.push({title:fn.name,preview:fn.title,label:fn.file,url:`functions/${fn.id}`});
    });
    results.innerHTML = matches.length ? matches.slice(0,30).map(match => `<a class="search-result" href="#${match.url}" data-close-search><small>${escape(match.label)}</small><strong>${escape(match.title)}</strong><p>${escape(match.preview)}</p></a>`).join("") : '<p>نتیجه‌ای پیدا نشد. نام تابع یا یک واژهٔ کوتاه‌تر را امتحان کن.</p>';
  }

  async function copyText(text) {
    try {
      await navigator.clipboard.writeText(text);
      toast("کد کپی شد.");
    } catch (_) {
      toast("کپی خودکار در این مرورگر مجاز نیست؛ متن کد را انتخاب و Ctrl+C بزن.");
    }
  }

  main.addEventListener("click", event => {
    const target = event.target.closest("button, [data-function]");
    if (!target) return;
    if (target.hasAttribute("data-complete")) {
      const id = Number(target.dataset.complete);
      if (state.completed.includes(id)) state.completed = state.completed.filter(value => value !== id);
      else state.completed.push(id);
      save();
      target.textContent = state.completed.includes(id) ? "✓ این فصل را خوانده‌ام (لغو علامت)" : "این فصل را فهمیدم؛ علامت بزن ✓";
      updateNavigation();
      toast(storageAvailable ? "پیشرفتت ذخیره شد." : "علامت تغییر کرد، ولی ذخیرهٔ مرورگر در دسترس نیست.");
    }
    if (target.dataset.function) location.hash = "functions/" + target.dataset.function;
    if (target.dataset.bookmark) {
      const id = target.dataset.bookmark;
      if (state.bookmarks.includes(id)) state.bookmarks = state.bookmarks.filter(value => value !== id);
      else state.bookmarks.push(id);
      save();
      if (location.hash.startsWith("#review")) reviewView();
      else {
        target.classList.toggle("saved",state.bookmarks.includes(id));
        target.textContent = state.bookmarks.includes(id) ? "★ ذخیره‌شده برای مرور" : "☆ نگه‌دار برای مرور";
      }
    }
    if (target.hasAttribute("data-copy")) copyText(target.closest(".code-block").querySelector("pre").textContent);
    if (target.dataset.copySource) {
      const context = target.dataset.copySource;
      const item = context.startsWith("file:") ? sources.find(s=>s.name === context.slice(5)) : functions.find(f=>f.id === context);
      if (item) copyText(item.code);
    }
    if (target.hasAttribute("data-line")) {
      const context = target.dataset.context;
      const item = context.startsWith("file:") ? sources.find(s=>s.name === context.slice(5)) : functions.find(f=>f.id === context);
      const index = Number(target.dataset.line);
      if (!item || !item.annotations[index]) return;
      main.querySelectorAll(".source-line").forEach(line => line.classList.remove("selected"));
      target.classList.add("selected");
      const number = (item.start || 1) + index;
      const panel = document.getElementById("lineExplanation");
      panel.innerHTML = `<span class="line-label">خط ${fa(number)} · ${escape(item.file || item.name)}</span><p>${escape(item.annotations[index])}</p>`;
      if (target.closest("details")) panel.scrollIntoView({block:"center",behavior:"smooth"});
    }
    if (target.hasAttribute("data-answer") && quizAnswers[quizIndex] === undefined) {
      quizAnswers[quizIndex] = Number(target.dataset.answer);
      const y = window.scrollY;
      quizView();
      window.scrollTo({top:y,behavior:"instant"});
    }
    const action = target.dataset.action;
    if (action === "next-question" && quizAnswers[quizIndex] !== undefined) {quizIndex++;quizView();}
    if (action === "restart-quiz") {quizIndex=0;quizAnswers=[];quizView();}
    if (action === "font-up" || action === "font-down") {
      state.font = Math.max(12,Math.min(17,state.font + (action === "font-up" ? 1 : -1)));
      document.documentElement.style.setProperty("--reader-size", state.font + "px");
      save();
    }
    if (action === "focus") {document.body.classList.toggle("focus-mode");target.textContent=document.body.classList.contains("focus-mode") ? "خروج از تمرکز" : "حالت تمرکز";}
    if (action === "print") window.print();
    if (action === "reset-progress" && confirm("فقط علامت خواندن فصل‌ها پاک شود؟ یادداشت‌ها و نشان توابع باقی می‌مانند.")) {
      state.completed=[];save();updateNavigation();toast("مسیر مطالعه از نو شروع شد.");
    }
    if (action === "export-notes") {
      const lines = ["یادداشت‌های من — کافهٔ هوشمند", "", ...Object.entries(state.notes).filter(([id,text])=>chapters[id] && typeof text === "string" && text.trim()).map(([id,text])=>chapters[id].title + "\n" + text + "\n"), "توابع نشان‌شده:", ...state.bookmarks];
      const url = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")],{type:"text/plain;charset=utf-8"}));
      const link = document.createElement("a");link.href=url;link.download="smartcafe-my-notes.txt";link.click();
      setTimeout(()=>URL.revokeObjectURL(url),1000);
    }
  });

  main.addEventListener("input", event => {
    if (event.target.hasAttribute("data-note")) {state.notes[event.target.dataset.note]=event.target.value;save();}
  });
  main.addEventListener("submit", event => {
    if (event.target.id === "labForm") {event.preventDefault();calculateLab();}
  });
  document.getElementById("searchButton").addEventListener("click",openSearch);
  document.getElementById("closeSearch").addEventListener("click",()=>dialog.close());
  searchInput.addEventListener("input",search);
  dialog.addEventListener("click",event => {if(event.target.closest("[data-close-search]")) dialog.close();});
  document.getElementById("menuToggle").addEventListener("click",()=>setSidebar(!document.getElementById("sidebar").classList.contains("open")));
  document.getElementById("mobileBackdrop").addEventListener("click",()=>setSidebar(false));
  document.getElementById("themeButton").addEventListener("click",()=>{
    state.theme = state.theme === "dark" ? "light" : "dark";
    document.body.classList.toggle("dark", state.theme === "dark");save();
  });
  document.addEventListener("keydown",event=>{
    if(event.key === "/" && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && !event.ctrlKey && !event.metaKey) {event.preventDefault();openSearch();}
    if(event.key === "Escape") setSidebar(false);
  });
  window.addEventListener("scroll",()=>{
    if(scrollFrame) return;
    scrollFrame=true;
    requestAnimationFrame(()=>{updateReadingProgress();scrollFrame=false;});
  },{passive:true});
  window.addEventListener("hashchange",route);
  document.body.classList.toggle("dark", state.theme === "dark");
  document.documentElement.style.setProperty("--reader-size",state.font + "px");
  route();
})();
