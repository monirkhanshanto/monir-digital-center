window.MDC_AUTH_READY.then((authenticated) => {
  if (!authenticated) return;
  "use strict";
  const DEFAULT_SERVICES = [
    "প্রত্যয়ন সেবা",
    "জন্ম নিবন্ধন",
    "অনলাইন আবেদন",
    "ছবি তোলা",
    "অন্যান্য অনলাইন সেবা",
  ];
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  let universalResults = null;
  const today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  // Store dates as ISO (YYYY-MM-DD) for reliable sorting; display everywhere as DD/MM/YYYY.
  const formatDate = (value) => {
    if (!value) return "";
    const raw = String(value).trim();
    let y, m, d;
    let match = raw.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (match) [, y, m, d] = match;
    else {
      match = raw.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
      if (match) [, d, m, y] = match;
      else return raw;
    }
    return `${String(d).padStart(2, "0")}/${String(m).padStart(2, "0")}/${y}`;
  };
  const money = (n) => `${Number(n || 0).toLocaleString("en-US")} টাকা`;
  const esc = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const dataStore = window.MDCDataStore;
  let page = "dashboard",
    editingBirth = null,
    editingOrder = null,
    editingAccount = null;
  let services = [], births = [], orders = [], accounts = [];

  // Dashboard language preference; this changes interface labels only, never stored records or print output.
  let dashboardLang = localStorage.getItem("mdc_dashboard_language") || "bn";
  const uiTranslations = {
    "ড্যাশবোর্ড":"Dashboard","জন্ম নিবন্ধন":"Birth Registration","গ্রাহক তালিকা":"Customer List",
    "সেবাসমূহ":"Services","নতুন কাজ":"New Work","আয় ও ব্যয়":"Income & Expense",
    "বকেয়া ও পেমেন্ট":"Due & Payment","রিপোর্ট":"Reports","সেটিংস":"Settings",
    "স্বাগতম":"Welcome","আপনার ডিজিটাল সেন্টারের আজকের সারসংক্ষেপ":"Today's digital center summary",
    "আজকের আয়":"Today's Income","মোট বকেয়া":"Total Due","আজকের জন্ম আবেদন":"Today's Birth Applications",
    "মোট গ্রাহক":"Total Customers","দ্রুত প্রবেশ":"Quick Access","নতুন জন্ম আবেদন":"New Birth Application",
    "নতুন আবেদন":"New Application","আবেদন তালিকা":"Application List","নাম":"Name","মোবাইল":"Mobile",
    "তারিখ":"Date","অবস্থা":"Status","মন্তব্য":"Comment","সেবা":"Service","ঠিকানা":"Address",
    "সংরক্ষণ":"Save","বাতিল":"Cancel","সম্পাদনা":"Edit","মুছুন":"Delete","খুঁজুন":"Search",
    "সব দেখুন":"View All","প্রিন্ট":"Print","ডাউনলোড":"Download","পরিমাণ":"Amount",
    "পেমেন্ট":"Payment","পরিশোধিত":"Paid","অপরিশোধিত":"Unpaid","নতুন":"New",
    "নতুন সেবা যোগ করুন":"Add New Service","সেবা যোগ করুন":"Add Service",
    "আবেদন নম্বর":"Application Number","জন্ম তারিখ":"Date of Birth","গ্রাম":"Village",
    "ফোন":"Phone","নোট":"Note","হিসাব":"Account","আজ":"Today",
    "English":"English","বাংলা":"Bangla"
  };
  const translateDashboard = () => {
    const map = dashboardLang === "en" ? uiTranslations : Object.fromEntries(Object.entries(uiTranslations).map(([bn,en])=>[en,bn]));
    const walker = document.createTreeWalker(document.querySelector(".app-shell"), NodeFilter.SHOW_TEXT);
    const nodes=[]; while(walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node=>{
      let value=node.nodeValue;
      for(const [from,to] of Object.entries(map)) value=value.split(from).join(to);
      node.nodeValue=value;
    });
    const toggle=document.getElementById("dashboardLangToggle");
    if(toggle) toggle.textContent=dashboardLang==="bn"?"English":"বাংলা";
    document.documentElement.lang=dashboardLang;
  };
  let languageBeforePrint = "bn";
  window.addEventListener("beforeprint",()=>{
    languageBeforePrint=dashboardLang;
    if(dashboardLang!=="bn"){dashboardLang="bn";translateDashboard();}
  });
  window.addEventListener("afterprint",()=>{
    if(languageBeforePrint!==dashboardLang){dashboardLang=languageBeforePrint;translateDashboard();}
  });
  document.getElementById("dashboardLangToggle")?.addEventListener("click",()=>{
    dashboardLang=dashboardLang==="bn"?"en":"bn";
    localStorage.setItem("mdc_dashboard_language",dashboardLang);
    render();
  });

  function toast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    setTimeout(() => el.classList.remove("show"), 2300);
  }
  function feeFor(dob) {
    if (!dob) return 0;
    const b = new Date(`${dob}T00:00:00`),
      n = new Date(`${today()}T00:00:00`);
    if (isNaN(b) || b > n) return 0;
    const days = Math.floor((n - b) / 86400000);
    if (days <= 44) return 0;
    if (
      days < 365 &&
      !(
        b.getFullYear() + 1 === n.getFullYear() &&
        b.getMonth() === n.getMonth() &&
        b.getDate() <= n.getDate()
      )
    )
      return 25;
    let one = new Date(b);
    one.setFullYear(one.getFullYear() + 1);
    return n < one ? 25 : 50;
  }
  function due(x) {
    return Math.max(0, Number(x.total || 0) - Number(x.paid || 0));
  }
  function status(x) {
    return due(x) === 0 ? "Paid" : "Unpaid";
  }
  function birthRows() {
    return births.map((x) => ({
      ...x,
      fee: Number(x.fee ?? feeFor(x.dob)),
      total: Number(x.total || 0),
      paid: Number(x.paid || 0),
    }));
  }
  function orderRows() {
    return orders.map((x) => ({
      ...x,
      total: Number(x.total || 0),
      paid: Number(x.paid || 0),
    }));
  }
  function allWork() {
    return [
      ...birthRows().map((x) => ({
        ...x,
        kind: "জন্ম নিবন্ধন",
        person: x.name,
      })),
      ...orderRows().map((x) => ({
        ...x,
        kind: x.service || "অন্যান্য",
        person: x.name,
      })),
    ];
  }
  function setPage(next) {
    page = next;
    editingBirth = null;
    editingOrder = null;
    editingAccount = null;
    $("#sidebar").classList.remove("open");
    render();
  }
  function nav() {
    $$(".nav-link").forEach((b) =>
      b.classList.toggle("active", b.dataset.page === page),
    );
    const names = {
      dashboard: "ড্যাশবোর্ড",
      birth: "জন্ম নিবন্ধন",
      customers: "গ্রাহক তালিকা",
      services: "সেবাসমূহ",
      orders: "নতুন কাজ",
      accounts: "আয় ও ব্যয়",
      dues: "বকেয়া ও পেমেন্ট",
      reports: "রিপোর্ট",
      settings: "সেটিংস",
    };
    $("#pageTitle").textContent = names[page] || "ড্যাশবোর্ড";
    $("#todayText").textContent = formatDate(today());
  }
  // Shared net-income algorithm for Dashboard and Reports.
  // Birth work: total amount minus government fee; orders: collected amount;
  // accounts: extra income minus expenses for the same date range.
  function calculateIncome(matchesDate) {
    const birthIncome = birthRows()
      .filter((x) => matchesDate(x.date))
      .reduce((sum, x) => sum + Number(x.total || 0) - Number(x.fee || 0), 0);
    const orderIncome = orderRows()
      .filter((x) => matchesDate(x.date))
      .reduce((sum, x) => sum + Number(x.paid || 0), 0);
    const extraIncome = accounts
      .filter((x) => matchesDate(x.date) && x.type === "income")
      .reduce((sum, x) => sum + Number(x.amount || 0), 0);
    const expenses = accounts
      .filter((x) => matchesDate(x.date) && x.type === "expense")
      .reduce((sum, x) => sum + Number(x.amount || 0), 0);
    return birthIncome + orderIncome + extraIncome - expenses;
  }
  function dailyIncome(date) {
    return calculateIncome((recordDate) => recordDate === date);
  }
  function monthlyIncome(date = today()) {
    const monthKey = String(date).slice(0, 7);
    return calculateIncome((recordDate) => String(recordDate || "").slice(0, 7) === monthKey);
  }
  let showTodayIncome = false;
  let showMonthlyIncome = false;
  function stats() {
    const b = birthRows(), o = orderRows();
    const totalDue = [...b, ...o].reduce((sum, x) => sum + due(x), 0);
    const todayApps = b.filter((x) => x.date === today()).length;
    return {
      todayNet: dailyIncome(today()),
      monthNet: monthlyIncome(today()),
      totalDue,
      todayApps,
      customers: new Set([...b, ...o].map((x) => (x.mobile || x.name).toLowerCase())).size,
    };
  }
  function eyeIcon(visible) {
    return visible
      ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></svg>`
      : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a15.7 15.7 0 0 1-3.1 3.8M6.2 6.2C3.5 8.1 2 12 2 12s3.6 7 10 7c1.2 0 2.3-.3 3.3-.7"/></svg>`;
  }
  function renderDashboard() {
    const s = stats();
    const masked = "••••••";
    return `<div class="page-heading"><div><h2>স্বাগতম</h2><p>আপনার ডিজিটাল সেন্টারের আজকের সারসংক্ষেপ</p></div><button class="btn btn-primary" data-go="birth">＋ নতুন জন্ম আবেদন</button></div><div class="stats-grid"><div class="stat-card income-card"><small>আজকের আয়</small><div class="income-value-row"><strong>${showTodayIncome ? Number(s.todayNet || 0).toLocaleString("en-US") + "৳" : masked}</strong><button class="income-eye" type="button" data-income-toggle="today" aria-label="আজকের আয় দেখান/লুকান" title="আয় দেখান বা লুকান">${eyeIcon(showTodayIncome)}</button></div></div><div class="stat-card income-card monthly-income-card"><small>মাসিক আয়</small><div class="income-value-row"><strong>${showMonthlyIncome ? Number(s.monthNet || 0).toLocaleString("en-US") + "৳" : masked}</strong><button class="income-eye" type="button" data-income-toggle="month" aria-label="মাসিক আয় দেখান/লুকান" title="আয় দেখান বা লুকান">${eyeIcon(showMonthlyIncome)}</button></div></div><div class="stat-card"><small>মোট বকেয়া</small><strong>${Number(s.totalDue || 0).toLocaleString("en-US")}৳</strong></div><div class="stat-card"><span class="stat-icon">▣</span><small>আজকের জন্ম আবেদন</small><strong>${s.todayApps}</strong></div></div><div class="panel"><h3>দ্রুত প্রবেশ</h3><div class="quick-grid"><button class="quick-card" data-go="birth"><strong>জন্ম নিবন্ধন</strong><small>নতুন আবেদন ও তালিকা</small></button><button class="quick-card" data-go="orders"><strong>নতুন কাজ</strong><small>সেবা অনুযায়ী কাজ যোগ</small></button><button class="quick-card" data-go="dues"><strong>পেমেন্ট হিসাব</strong><small>Paid / Unpaid ও বকেয়া</small></button><button class="quick-card" data-go="customers"><strong>গ্রাহক তালিকা</strong><small>সকল গ্রাহকের তথ্য</small></button><button class="quick-card" data-go="accounts"><strong>আয় ও ব্যয়</strong><small>হিসাব যোগ ও পর্যালোচনা</small></button><button class="quick-card" data-go="reports"><strong>রিপোর্ট</strong><small>তারিখ অনুযায়ী রিপোর্ট</small></button></div></div><div class="notice" style="margin-top:16px">আয়ের হিসাব: জন্ম নিবন্ধনের মোট টাকা − সরকারি ফি + নতুন কাজের জমাকৃত টাকা + আলাদাভাবে যোগ করা আয়।</div>`;
  }
  function bindDashboard() {
    $$("[data-income-toggle]").forEach((button) => {
      button.addEventListener("click", () => {
        if (button.dataset.incomeToggle === "today") showTodayIncome = !showTodayIncome;
        if (button.dataset.incomeToggle === "month") showMonthlyIncome = !showMonthlyIncome;
        render();
      });
    });
  }
  function birthForm(x = {}) {
    return `<div class="form-card"><h3>${x.id ? "আবেদন সম্পাদনা" : "নতুন জন্ম নিবন্ধন আবেদন"}</h3><form id="birthForm"><div class="form-grid">
<div class="field"><label>আবেদনের তারিখ <span class="required">*</span></label><input name="date" type="date" lang="en-GB" value="${esc(x.date || today())}" required></div>
<div class="field"><label>গ্রাহকের নাম <span class="required">*</span></label><input name="name" value="${esc(x.name || "")}" required placeholder="পূর্ণ নাম"></div>
<div class="field"><label>জন্ম তারিখ (DD/MM/YYYY) <span class="required">*</span></label><input id="dobDate" name="dob" type="text" inputmode="numeric" autocomplete="bday" maxlength="10" pattern="\\d{2}/\\d{2}/\\d{4}" placeholder="DD/MM/YYYY" value="${esc(formatDate(x.dob || ""))}" required></div>
<div class="field"><label>আবেদন নম্বর <span class="required">*</span></label><input name="applicationNo" value="${esc(x.applicationNo || "")}" required></div>
<div class="field"><label>আবেদনের ধরন <span class="required">*</span></label><select name="type" required><option value="">নির্বাচন করুন</option>${["নতুন জন্ম নিবন্ধন", "পুনর্মুদ্রণ", "জন্ম নিবন্ধন সংশোধন"].map((v) => `<option ${x.type === v ? "selected" : ""}>${v}</option>`).join("")}</select></div>
<div class="field"><label>মোবাইল নম্বর</label><input name="mobile" value="${esc(x.mobile || "")}" inputmode="tel"></div>
<div class="field"><label>গ্রাম / এলাকা</label><input name="village" value="${esc(x.village || "")}" placeholder="গ্রাম বা এলাকার নাম"></div>
<div class="field"><label>মন্তব্য</label><input name="comment" value="${esc(x.comment || "")}" placeholder="প্রয়োজনীয় মন্তব্য"></div>
<div class="field"><label>মোট টাকা</label><input name="total" type="number" min="0" step="1" value="${x.total ?? 150}" required></div>
<div class="field"><label>জমা টাকা <span class="required">*</span></label><input name="paid" type="number" min="0" step="1" value="${x.id ? x.paid : ""}" required placeholder="জমা টাকার পরিমাণ"></div>
<div class="field"><label>ডেলিভারি অবস্থা</label><select name="delivery">${["submit", "received", "Higher A", "printed", "delivered", "Possible duplicate", "rejected"].map((v) => `<option value="${v}" ${(x.delivery || "submit") === v ? "selected" : ""}>${v}</option>`).join("")}</select></div>
</div><div class="form-actions"><button class="btn btn-primary" type="submit">${x.id ? "আপডেট করুন" : "আবেদন সংরক্ষণ করুন"}</button><button class="btn btn-light" type="button" id="birthCancel">বাতিল</button></div></form></div>`;
  }
  function renderBirth() {
    const rows = birthRows();
    return `${birthForm(editingBirth || {})}<div class="page-heading"><div><h2>জন্ম নিবন্ধন আবেদন তালিকা</h2><p>আবেদন খুঁজুন, সম্পাদনা করুন এবং রিপোর্ট প্রিন্ট করুন</p></div></div><div class="toolbar no-print"><input id="birthSearch" placeholder="নাম / আবেদন নম্বর / মোবাইল খুঁজুন"><input id="birthDateFilter" type="date" lang="en-GB"><button class="btn btn-light" id="universalSearchToggle" type="button">ইউনিভার্সাল সার্চ</button><button class="btn btn-light" id="birthPrint">দৈনিক রিপোর্ট প্রিন্ট</button></div><div id="universalSearchPanel" class="form-card no-print hidden"><h3>ইউনিভার্সাল সার্চ</h3><div class="form-grid"><div class="field"><label>শুরুর তারিখ</label><input id="univStartDate" type="date" lang="en-GB"></div><div class="field"><label>শেষ তারিখ</label><input id="univEndDate" type="date" lang="en-GB"></div><div class="field"><label>ধরন</label><select id="univType"><option value="">সব ধরন</option>${["নতুন জন্ম নিবন্ধন", "পুনর্মুদ্রণ", "জন্ম নিবন্ধন সংশোধন"].map(v => `<option value="${v}">${v}</option>`).join("")}</select></div><div class="field"><label>গ্রাম</label><select id="univVillage"><option value="">সব গ্রাম</option>${[...new Set(rows.map(x => x.village).filter(Boolean))].sort().map(v => `<option value="${esc(v)}">${esc(v)}</option>`).join("")}</select></div><div class="field"><label>মোবাইল</label><input id="univMobile" inputmode="tel" placeholder="মোবাইল নম্বরের অংশ লিখুন"></div><div class="field"><label>ডেলিভারি</label><select id="univDelivery"><option value="">সব অবস্থা</option>${["submit", "received", "Higher A", "printed", "delivered", "Possible duplicate", "rejected"].map(v => `<option value="${v}">${v}</option>`).join("")}</select></div><div class="field"><label>পেমেন্ট</label><select id="univPayment"><option value="">সব পেমেন্ট</option><option value="Paid">Paid</option><option value="Unpaid">Unpaid</option></select></div></div><div class="form-actions"><button class="btn btn-primary" id="univSearchRun" type="button">সার্চ করুন</button><button class="btn btn-light" id="univSearchReset" type="button">রিসেট</button><button class="btn btn-success" id="univSearchPrint" type="button">সার্চের ফলাফল প্রিন্ট</button></div><div class="form-actions" id="bulkDeliveryTools"><label>নির্বাচিত আবেদনের ডেলিভারি</label><select id="bulkDeliveryValue"><option value="">নতুন অবস্থা নির্বাচন</option>${["submit", "received", "Higher A", "printed", "delivered", "Possible duplicate", "rejected"].map(v => `<option value="${v}">${v}</option>`).join("")}</select><button class="btn btn-primary" id="bulkDeliveryApply" type="button">নির্বাচিতগুলো আপডেট</button><button class="btn btn-light" id="bulkSelectAll" type="button">সব নির্বাচন</button></div><p class="subtle" id="univResultCount">সার্চের জন্য তথ্য নির্বাচন করুন।</p></div><div class="table-wrap"><table class="data-table"><thead><tr><th>ক্রম</th><th>আবেদনের তারিখ</th><th>গ্রাহক</th><th>জন্ম তারিখ</th><th>আবেদন নম্বর</th><th>ধরন</th><th>মোবাইল</th><th>এলাকা</th><th>টাকা</th><th>পেমেন্ট</th><th>ডেলিভারি</th><th>মন্তব্য</th><th class="no-print">অ্যাকশন</th></tr></thead><tbody id="birthTbody">${birthTableRows(rows)}</tbody></table></div>`;
  }
  function birthTableRows(rows) {
    if (!rows.length)
      return `<tr><td colspan="13" class="empty">কোনো আবেদন পাওয়া যায়নি</td></tr>`;
    return rows
      .map(
        (x, i) =>
          `<tr><td>${universalResults !== null ? `<input class="univ-row-select" type="checkbox" value="${esc(x.id)}" aria-label="${esc(x.name)} নির্বাচন"> ` : ""}${i + 1}</td><td>${esc(formatDate(x.date))}</td><td>${esc(x.name)}</td><td>${esc(formatDate(x.dob))}</td><td>${esc(x.applicationNo)}</td><td>${esc(x.type)}</td><td>${esc(x.mobile)}</td><td>${esc(x.village)}</td><td>${money(x.total)}</td><td><span class="status ${status(x) === "Paid" ? "paid" : "unpaid"}">${status(x) === "Paid" ? "Paid" : "Unpaid"}</span></td><td>${esc(x.delivery)}</td><td>${esc(x.comment)}</td><td class="no-print"><div class="inline-actions"><button class="btn btn-light btn-sm" data-edit-birth="${x.id}">এডিট</button><button class="btn btn-danger btn-sm" data-del-birth="${x.id}">মুছুন</button></div></td></tr>`,
      )
      .join("");
  }
  function customerGroups() {
    const map = new Map();
    allWork().forEach((x) => {
      const key = String(x.mobile || x.person || "").trim().toLowerCase();
      if (!map.has(key)) map.set(key, { key, name: x.person, mobile: x.mobile || "", count: 0, last: x.date, service: x.kind });
      const c = map.get(key);
      c.count++;
      if (x.date > c.last) { c.last = x.date; c.service = x.kind; }
    });
    return [...map.values()];
  }
  function renderCustomers() {
    const list = customerGroups();
    return `<div class="page-heading"><div><h2>গ্রাহক তালিকা</h2><p>জন্ম নিবন্ধন ও নতুন কাজ থেকে গ্রাহকের তথ্য স্বয়ংক্রিয়ভাবে যুক্ত হয়। পূর্বের কাজ দেখতে গ্রাহকের নামে ক্লিক করুন।</p></div></div><div class="toolbar"><input id="customerSearch" placeholder="নাম বা মোবাইল দিয়ে খুঁজুন"></div><div class="table-wrap"><table class="data-table"><thead><tr><th>ক্রম</th><th>গ্রাহকের নাম</th><th>মোবাইল</th><th>মোট কাজ</th><th>সর্বশেষ কাজের তারিখ</th><th>সর্বশেষ সেবা</th></tr></thead><tbody id="customerBody">${customerRows(list)}</tbody></table></div><div id="customerHistoryModal" class="customer-history-modal" aria-hidden="true"><section class="customer-history-dialog" role="dialog" aria-modal="true" aria-labelledby="customerHistoryTitle"><div class="customer-history-head"><div><h2 id="customerHistoryTitle">গ্রাহকের কাজের ইতিহাস</h2><p id="customerHistoryMeta"></p></div><button type="button" class="customer-history-close" id="customerHistoryClose" aria-label="বন্ধ করুন">×</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>তারিখ</th><th>কাজ / সেবা</th><th>আবেদন নম্বর</th><th>মোট টাকা</th><th>জমা</th><th>বকেয়া</th><th>পেমেন্ট</th><th>ডেলিভারি</th></tr></thead><tbody id="customerHistoryBody"></tbody></table></div></section></div>`;
  }
  function customerRows(list) {
    return list.length
      ? list.map((x, i) => `<tr><td>${i + 1}</td><td><button type="button" class="customer-name-link" data-customer-key="${esc(encodeURIComponent(x.key))}">${esc(x.name)}</button></td><td>${esc(x.mobile)}</td><td>${x.count}</td><td>${esc(x.last)}</td><td>${esc(x.service)}</td></tr>`).join("")
      : `<tr><td colspan="6" class="empty">এখনো কোনো গ্রাহক যোগ হয়নি</td></tr>`;
  }
  function openCustomerHistory(key) {
    const work = allWork().filter((x) => String(x.mobile || x.person || "").trim().toLowerCase() === key).sort((a, b) => String(b.date || "").localeCompare(String(a.date || "")));
    if (!work.length) return;
    const modal = $("#customerHistoryModal");
    const first = work[0];
    $("#customerHistoryTitle").textContent = first.person || first.name || "গ্রাহকের কাজের ইতিহাস";
    $("#customerHistoryMeta").textContent = `${first.mobile ? `মোবাইল: ${first.mobile} · ` : ""}মোট কাজ: ${work.length}টি`;
    $("#customerHistoryBody").innerHTML = work.map((x) => `<tr><td>${esc(formatDate(x.date))}</td><td>${esc(x.kind)}</td><td>${esc(x.applicationNo || "—")}</td><td>${money(x.total)}</td><td>${money(x.paid)}</td><td>${money(due(x))}</td><td><span class="status ${status(x) === "Paid" ? "paid" : "unpaid"}">${status(x) === "Paid" ? "পরিশোধিত" : "বকেয়া"}</span></td><td>${esc(x.delivery || "—")}</td></tr>`).join("");
    modal.classList.add("open"); modal.setAttribute("aria-hidden", "false"); document.body.classList.add("customer-history-open");
  }
  function renderServices() {
    return `<div class="page-heading"><div><h2>সেবাসমূহ</h2><p>সেন্টারে দেওয়া সেবার তালিকা পরিচালনা করুন</p></div></div><div class="form-card"><h3>নতুন সেবা যোগ করুন</h3><form id="serviceForm" class="toolbar"><input name="service" required placeholder="সেবার নাম লিখুন"><button class="btn btn-primary">সেবা যোগ করুন</button></form></div><div class="table-wrap"><table class="data-table"><thead><tr><th>ক্রম</th><th>সেবার নাম</th><th>অ্যাকশন</th></tr></thead><tbody>${services.map((s, i) => `<tr><td>${i + 1}</td><td>${esc(s)}</td><td><button class="btn btn-danger btn-sm" data-del-service="${i}">মুছুন</button></td></tr>`).join("")}</tbody></table></div>`;
  }
  function orderForm(x = {}) {
    return `<div class="form-card"><h3>${x.id ? "কাজ সম্পাদনা" : "নতুন কাজ যোগ করুন"}</h3><form id="orderForm"><div class="form-grid"><div class="field"><label>তারিখ *</label><input name="date" type="date" lang="en-GB" value="${esc(x.date || today())}" required></div><div class="field"><label>গ্রাহকের নাম *</label><input name="name" value="${esc(x.name || "")}" required></div><div class="field"><label>মোবাইল</label><input name="mobile" value="${esc(x.mobile || "")}"></div><div class="field"><label>সেবার নাম *</label><select name="service" required><option value="">নির্বাচন করুন</option>${services.map((s) => `<option ${x.service === s ? "selected" : ""}>${esc(s)}</option>`).join("")}</select></div><div class="field"><label>মোট টাকা *</label><input name="total" type="number" min="0" value="${x.total ?? ""}" required></div><div class="field"><label>জমা টাকা *</label><input name="paid" type="number" min="0" value="${x.id ? x.paid : ""}" required></div><div class="field"><label>মন্তব্য</label><input name="comment" value="${esc(x.comment || "")}"></div></div><div class="form-actions"><button class="btn btn-primary">সংরক্ষণ করুন</button><button type="button" class="btn btn-light" id="orderCancel">বাতিল</button></div></form></div>`;
  }
  function renderOrders() {
    const rows = orderRows();
    return `${orderForm(editingOrder || {})}<div class="page-heading"><h2>কাজের তালিকা</h2></div><div class="toolbar no-print"><input id="orderListSearch" type="search" placeholder="গ্রাহকের নাম, মোবাইল বা সেবা দিয়ে খুঁজুন" aria-label="নতুন কাজের তালিকা খুঁজুন"></div><div class="table-wrap"><table class="data-table"><thead><tr><th>তারিখ</th><th>গ্রাহক</th><th>মোবাইল</th><th>সেবা</th><th>মোট</th><th>জমা</th><th>বকেয়া</th><th>অবস্থা</th><th>অ্যাকশন</th></tr></thead><tbody id="orderListBody">${rows.length ? rows.map((x) => `<tr><td>${esc(formatDate(x.date))}</td><td>${esc(x.name)}</td><td>${esc(x.mobile)}</td><td>${esc(x.service)}</td><td>${money(x.total)}</td><td>${money(x.paid)}</td><td>${money(due(x))}</td><td><span class="status ${status(x) === "Paid" ? "paid" : "unpaid"}">${status(x)}</span></td><td><button class="btn btn-light btn-sm" data-edit-order="${x.id}">এডিট</button> <button class="btn btn-danger btn-sm" data-del-order="${x.id}">মুছুন</button></td></tr>`).join("") : `<tr><td colspan="9" class="empty">কোনো কাজ যোগ করা হয়নি</td></tr>`}</tbody></table></div>`;
  }
  function renderDues() {
    const rows = allWork().filter((x) => due(x) > 0);
    const total = rows.reduce((s, x) => s + due(x), 0);
    return `<div class="page-heading"><div><h2>বকেয়া ও পেমেন্ট</h2><p>জন্ম নিবন্ধন ও অন্যান্য কাজের পেমেন্ট অবস্থা</p></div><button class="btn btn-light" onclick="window.print()">প্রিন্ট</button></div><div class="stats-grid"><div class="stat-card"><small>মোট বকেয়া</small><strong>${money(total)}</strong></div><div class="stat-card"><small>বকেয়া কাজের সংখ্যা</small><strong>${rows.length}</strong></div><div class="stat-card"><small>Paid কাজ</small><strong>${allWork().filter((x) => status(x) === "Paid").length}</strong></div><div class="stat-card"><small>Unpaid কাজ</small><strong>${rows.length}</strong></div></div><div class="toolbar no-print"><input id="duesSearch" type="search" placeholder="গ্রাহকের নাম বা মোবাইল দিয়ে খুঁজুন" aria-label="বকেয়া তালিকা খুঁজুন"></div><div class="table-wrap"><table class="data-table"><thead><tr><th>তারিখ</th><th>গ্রাহক</th><th>সেবা</th><th>মোট টাকা</th><th>জমা</th><th>বকেয়া</th><th>অবস্থা</th></tr></thead><tbody id="duesBody">${rows.length ? rows.map((x) => `<tr><td>${esc(formatDate(x.date))}</td><td><button type="button" class="customer-name-link" data-due-customer="${esc(encodeURIComponent(String(x.person || "").trim().toLowerCase()))}">${esc(x.person)}</button></td><td>${esc(x.kind)}</td><td>${money(x.total)}</td><td>${money(x.paid)}</td><td class="amount">${money(due(x))}</td><td><span class="status unpaid">Unpaid</span></td></tr>`).join("") : `<tr><td colspan="7" class="empty">কোনো বকেয়া নেই</td></tr>`}</tbody></table></div><div id="dueCustomerModal" class="customer-history-modal" aria-hidden="true"><section class="customer-history-dialog" role="dialog" aria-modal="true" aria-labelledby="dueCustomerTitle"><div class="customer-history-head"><div><h2 id="dueCustomerTitle">গ্রাহকের সকল বকেয়া</h2><p id="dueCustomerMeta"></p></div><button type="button" class="customer-history-close" id="dueCustomerClose" aria-label="বন্ধ করুন">×</button></div><div class="table-wrap"><table class="data-table"><thead><tr><th>তারিখ</th><th>কাজ / সেবা</th><th>মোট টাকা</th><th>জমা</th><th>বকেয়া</th></tr></thead><tbody id="dueCustomerBody"></tbody></table></div></section></div>`;
  }
  function bindDues() {
    const allDueRows = allWork().filter((x) => due(x) > 0);
    const body = $("#duesBody");
    const search = $("#duesSearch");
    const rowHtml = (rows) => rows.length ? rows.map((x) => `<tr><td>${esc(formatDate(x.date))}</td><td><button type="button" class="customer-name-link" data-due-customer="${esc(encodeURIComponent(String(x.person || "").trim().toLowerCase()))}">${esc(x.person)}</button></td><td>${esc(x.kind)}</td><td>${money(x.total)}</td><td>${money(x.paid)}</td><td class="amount">${money(due(x))}</td><td><span class="status unpaid">Unpaid</span></td></tr>`).join("") : `<tr><td colspan="7" class="empty">কোনো বকেয়া পাওয়া যায়নি</td></tr>`;
    search.oninput = () => {
      const q = search.value.trim().toLocaleLowerCase();
      body.innerHTML = rowHtml(allDueRows.filter((x) => `${x.person} ${x.mobile || ""}`.toLocaleLowerCase().includes(q)));
    };
    const modal = $("#dueCustomerModal");
    body.addEventListener("click", (event) => {
      const button = event.target.closest("[data-due-customer]");
      if (!button) return;
      const key = decodeURIComponent(button.dataset.dueCustomer);
      const matching = allDueRows.filter((x) => String(x.person || "").trim().toLocaleLowerCase() === key).sort((a,b) => String(b.date || "").localeCompare(String(a.date || "")));
      if (!matching.length) return;
      $("#dueCustomerTitle").textContent = matching[0].person || "গ্রাহকের সকল বকেয়া";
      $("#dueCustomerMeta").textContent = `মোট বকেয়া কাজ: ${matching.length}টি · সর্বমোট বকেয়া: ${money(matching.reduce((sum,x)=>sum+due(x),0))}`;
      $("#dueCustomerBody").innerHTML = matching.map((x) => `<tr><td>${esc(formatDate(x.date))}</td><td>${esc(x.kind)}</td><td>${money(x.total)}</td><td>${money(x.paid)}</td><td class="amount">${money(due(x))}</td></tr>`).join("");
      modal.classList.add("open"); modal.setAttribute("aria-hidden","false"); document.body.classList.add("customer-history-open");
    });
    const close = () => { modal.classList.remove("open"); modal.setAttribute("aria-hidden","true"); document.body.classList.remove("customer-history-open"); };
    $("#dueCustomerClose").onclick = close;
    modal.addEventListener("click",(event)=>{if(event.target===modal) close();});
    document.addEventListener("keydown",function closeDueOnEscape(event){if(event.key==="Escape"&&modal.classList.contains("open")){close();document.removeEventListener("keydown",closeDueOnEscape);}});
  }
  function renderAccounts() {
    return `<div class="page-heading"><div><h2>আয় ও ব্যয়</h2><p>অতিরিক্ত আয় বা ব্যয়ের হিসাব লিখে রাখুন</p></div></div><div class="form-card"><h3>নতুন হিসাব যোগ করুন</h3><form id="accountForm"><div class="form-grid"><div class="field"><label>তারিখ *</label><input type="date" lang="en-GB" name="date" value="${today()}" required></div><div class="field"><label>ধরন *</label><select name="type" required><option value="">নির্বাচন করুন</option><option value="income">আয়</option><option value="expense">ব্যয়</option></select></div><div class="field"><label>খাত *</label><input name="category" required placeholder="যেমন: ফটোকপি / বিদ্যুৎ বিল"></div><div class="field"><label>টাকার পরিমাণ *</label><input name="amount" type="number" min="1" required></div><div class="field"><label>মন্তব্য</label><input name="note"></div></div><div class="form-actions"><button class="btn btn-primary">হিসাব সংরক্ষণ</button></div></form></div><div class="toolbar no-print"><input id="accountListSearch" type="search" placeholder="তারিখ, ধরন, খাত বা মন্তব্য দিয়ে খুঁজুন" aria-label="আয় ও ব্যয়ের তালিকা খুঁজুন"></div><div class="table-wrap"><table class="data-table"><thead><tr><th>তারিখ</th><th>ধরন</th><th>খাত</th><th>পরিমাণ</th><th>মন্তব্য</th><th>অ্যাকশন</th></tr></thead><tbody id="accountListBody">${
      accounts.length
        ? accounts
            .slice()
            .reverse()
            .map(
              (x) =>
                `<tr><td>${esc(formatDate(x.date))}</td><td>${x.type === "income" ? "আয়" : "ব্যয়"}</td><td>${esc(x.category)}</td><td>${money(x.amount)}</td><td>${esc(x.note)}</td><td><button class="btn btn-danger btn-sm" data-del-account="${x.id}">মুছুন</button></td></tr>`,
            )
            .join("")
        : `<tr><td colspan="6" class="empty">কোনো হিসাব পাওয়া যায়নি</td></tr>`
    }</tbody></table></div>`;
  }
  function dailyIncomeRows() {
    const recordedDates = [
      ...birthRows().map((x) => x.date),
      ...orderRows().map((x) => x.date),
      ...accounts.map((x) => x.date),
    ].filter(Boolean).sort();
    if (!recordedDates.length) return [];
    const firstDate = recordedDates[0];
    const lastDate = today() > recordedDates[recordedDates.length - 1]
      ? today()
      : recordedDates[recordedDates.length - 1];
    const dates = [];
    const cursor = new Date(firstDate + "T12:00:00");
    const last = new Date(lastDate + "T12:00:00");
    while (cursor <= last) {
      dates.push(cursor.toISOString().slice(0, 10));
      cursor.setDate(cursor.getDate() + 1);
    }
    return dates.map((date) => {
      const birthRecords = birthRows().filter((x) => x.date === date);
      // Show the full amount collected/charged for birth registration, including government fees.
      const birthIncome = birthRecords
        .reduce((sum, x) => sum + Number(x.total || 0), 0);
      const governmentFees = birthRecords
        .reduce((sum, x) => sum + Number(x.fee || 0), 0);
      const otherIncome = orderRows()
        .filter((x) => x.date === date)
        .reduce((sum, x) => sum + Number(x.paid || 0), 0)
        + accounts.filter((x) => x.date === date && x.type === "income")
          .reduce((sum, x) => sum + Number(x.amount || 0), 0);
      const otherExpenses = accounts
        .filter((x) => x.date === date && x.type === "expense")
        .reduce((sum, x) => sum + Number(x.amount || 0), 0);
      const expense = governmentFees + otherExpenses;
      return { date, birthIncome, otherIncome, expense, total: birthIncome + otherIncome - expense };
    });
  }
  function dailyIncomeTable(selectedDate = "") {
    const rows = dailyIncomeRows().filter((x) => !selectedDate || x.date === selectedDate);
    return `<div class="table-wrap"><table class="data-table"><thead><tr><th>ক্রম</th><th>তারিখ</th><th>জন্ম নিবন্ধন</th><th>অন্যান্য কাজ</th><th>ব্যয়</th><th>মোট আয়</th></tr></thead><tbody>${rows.length ? rows.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(formatDate(x.date))}</td><td>${x.birthIncome > 0 ? money(x.birthIncome) : "—"}</td><td>${x.otherIncome > 0 ? money(x.otherIncome) : "—"}</td><td>${x.expense > 0 ? money(x.expense) : "—"}</td><td><strong>${x.birthIncome + x.otherIncome + x.expense > 0 ? money(x.total) : "বন্ধ"}</strong></td></tr>`).join("") : `<tr><td colspan="6" class="empty">${selectedDate ? "এই তারিখে কোনো আয় পাওয়া যায়নি" : "এখনো কোনো আয় পাওয়া যায়নি"}</td></tr>`}</tbody></table></div>`;
  }
  function renderReports() {
    return `<div class="page-heading"><div><h2>রিপোর্ট</h2><p>নির্বাচিত তারিখের কাজ ও আর্থিক সারসংক্ষেপ</p></div></div><div class="panel" style="margin-bottom:18px"><h3>তারিখ অনুযায়ী দৈনিক আয়ের তালিকা</h3><p class="subtle">যে তারিখে আয় হয়েছে, শুধু সেই তারিখগুলো ধারাবাহিকভাবে দেখানো হবে।</p><div class="toolbar no-print"><label for="incomeDateSearch">নির্দিষ্ট তারিখ খুঁজুন</label><input id="incomeDateSearch" type="date" lang="en-GB"><button class="btn btn-light" id="incomeDateClear" type="button">সব তারিখ</button></div><div id="dailyIncomeOutput"></div></div><div class="toolbar no-print"><label>তারিখ নির্বাচন করুন</label><input id="reportDate" type="date" lang="en-GB" value="${today()}"><button class="btn btn-light" id="reportPrint">প্রিন্ট রিপোর্ট</button></div><div id="reportOutput"></div>`;
  }
  function reportContent(date) {
    const rows = allWork().filter((x) => x.date === date);
    const income = dailyIncome(date);
    const expense = accounts
      .filter((x) => x.date === date && x.type === "expense")
      .reduce((s, x) => s + Number(x.amount), 0);
    return `<div class="print-title"><h2>মনির ডিজিটাল সেন্টার</h2><p>দৈনিক কাজের রিপোর্ট — ${esc(formatDate(date))}</p></div><div class="date-summary"><div class="mini-stat">মোট কাজ <strong>${rows.length}</strong></div><div class="mini-stat">আয় <strong>${money(income)}</strong></div><div class="mini-stat">ব্যয় <strong>${money(expense)}</strong></div></div><div class="table-wrap"><table class="data-table"><thead><tr><th>ক্রম</th><th>তারিখ</th><th>গ্রাহক</th><th>সেবা</th><th>মোট</th><th>জমা</th><th>বকেয়া</th><th>পেমেন্ট</th><th>মন্তব্য</th></tr></thead><tbody>${rows.length ? rows.map((x, i) => `<tr><td>${universalResults !== null ? `<input class="univ-row-select" type="checkbox" value="${esc(x.id)}" aria-label="${esc(x.name)} নির্বাচন"> ` : ""}${i + 1}</td><td>${esc(formatDate(x.date))}</td><td>${esc(x.person)}</td><td>${esc(x.kind)}</td><td>${money(x.total)}</td><td>${money(x.paid)}</td><td>${money(due(x))}</td><td>${status(x)}</td><td>${esc(x.comment)}</td></tr>`).join("") : `<tr><td colspan="9" class="empty">এই তারিখে কোনো কাজ নেই</td></tr>`}</tbody></table></div>`;
  }
  function renderSettings() {
    return `<div class="page-heading"><div><h2>সেটিংস</h2><p>অ্যাপ সম্পর্কিত তথ্য</p></div></div><div class="panel"><h3>ডেটা সংরক্ষণ</h3><p>জন্ম নিবন্ধন, অর্ডার, আয়-ব্যয় ও সেবার তথ্য Supabase Database-এ সংরক্ষিত হয় এবং অনুমোদিত অ্যাকাউন্টে সিঙ্ক হয়। নিয়মিত JSON ব্যাকআপ ডাউনলোড করে নিরাপদ স্থানে রাখুন।</p><button class="btn btn-light" id="exportData">ডেটা ব্যাকআপ ডাউনলোড</button><label class="btn btn-light" for="importData" style="display:inline-block;margin-left:8px">ব্যাকআপ ফিরিয়ে আনুন</label><input id="importData" type="file" accept="application/json" class="hidden"></div>`;
  }
  function bindListSearch(inputId, bodyId) {
    const input = $("#" + inputId), body = $("#" + bodyId);
    if (!input || !body) return;
    input.addEventListener("input", () => {
      const query = input.value.trim().toLocaleLowerCase();
      [...body.querySelectorAll("tr")].forEach(row => {
        if (row.querySelector(".empty")) return;
        row.hidden = !row.textContent.toLocaleLowerCase().includes(query);
      });
      const visible = [...body.querySelectorAll("tr")].filter(row => !row.querySelector(".empty") && !row.hidden).length;
      let empty = body.querySelector(".search-empty");
      if (!visible && query) {
        if (!empty) {
          empty = document.createElement("tr");
          empty.className = "search-empty";
          const columns = body.closest("table")?.querySelectorAll("thead th").length || 1;
          empty.innerHTML = `<td colspan="${columns}" class="empty">কোনো তথ্য পাওয়া যায়নি</td>`;
          body.appendChild(empty);
        }
      } else if (empty) empty.remove();
    });
  }
  function render() {
    nav();
    const workspace = document.querySelector(".workspace");
    if (workspace) workspace.classList.toggle("dashboard-active", page === "dashboard");
    const content = $("#pageContent");
    const views = {
      dashboard: renderDashboard,
      birth: renderBirth,
      customers: renderCustomers,
      services: renderServices,
      orders: renderOrders,
      accounts: renderAccounts,
      dues: renderDues,
      reports: renderReports,
      settings: renderSettings,
    };
    content.innerHTML = (views[page] || renderDashboard)();
    if (page === "dashboard") bindDashboard();
    if (page === "orders") bindListSearch("orderListSearch", "orderListBody");
    if (page === "accounts") bindListSearch("accountListSearch", "accountListBody");
    if (page === "birth") bindBirth();
    if (page === "customers") bindCustomers();
    if (page === "dues") bindDues();
    if (page === "reports") bindReport();
    if (page === "settings") bindSettings();
    translateDashboard();
  }
  function bindBirth() {
    const form = $("#birthForm");
    $("#birthCancel").onclick = () => {
      editingBirth = null;
      render();
    };
    const dobField = $("#dobDate");
    dobField.addEventListener("input", () => {
      const digits = dobField.value.replace(/\D/g, "").slice(0, 8);
      dobField.value = digits.length > 4 ? `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}` : digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    });
    form.onsubmit = async (e) => {
      e.preventDefault();
      const fd = new FormData(form);
      const dobInput = String(fd.get("dob") || "").trim();
      const dobMatch = dobInput.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
      let dob = "";
      if (dobMatch) {
        const [, dd, mm, yyyy] = dobMatch;
        const candidate = `${yyyy}-${mm}-${dd}`;
        const parsed = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
        const isValidCalendarDate =
          parsed.getFullYear() === Number(yyyy) &&
          parsed.getMonth() === Number(mm) - 1 &&
          parsed.getDate() === Number(dd);
        if (isValidCalendarDate && candidate <= today()) dob = candidate;
      }
      if (!dob) {
        toast("জন্ম তারিখ DD/MM/YYYY ফরম্যাটে সঠিকভাবে লিখুন (যেমন 25/03/2001)");
        return;
      }
      const total = Number(fd.get("total")),
        paid = Number(fd.get("paid"));
      if (total < 0 || paid < 0) {
        toast("টাকার পরিমাণ সঠিক দিন");
        return;
      }
      const rec = {
        id: editingBirth?.id || crypto.randomUUID(),
        date: fd.get("date"),
        name: fd.get("name").trim(),
        dob,
        applicationNo: fd.get("applicationNo").trim(),
        type: fd.get("type"),
        mobile: fd.get("mobile").trim(),
        village: fd.get("village").trim(),
        comment: fd.get("comment").trim(),
        fee: feeFor(dob),
        total,
        paid,
        delivery: fd.get("delivery"),
      };
      const previous = births.slice();
      if (editingBirth) births = births.map((x) => (x.id === rec.id ? rec : x));
      else births.push(rec);
      try { await dataStore.saveBirth(rec); editingBirth = null; toast("আবেদন Supabase-এ সংরক্ষণ হয়েছে"); render(); }
      catch (err) { births = previous; console.error(err); toast(err.message || "Supabase-এ আবেদন সংরক্ষণ হয়নি"); }
    };
    $("#birthSearch").oninput = filterBirth;
    $("#birthDateFilter").onchange = filterBirth;
    $("#birthPrint").onclick = printBirth;
    const panel = $("#universalSearchPanel");
    $("#universalSearchToggle").onclick = () => panel.classList.toggle("hidden");
    $("#univSearchRun").onclick = runUniversalSearch;
    $("#univSearchPrint").onclick = printUniversalResults;
    $("#bulkDeliveryApply").onclick = bulkUpdateDelivery;
    $("#bulkSelectAll").onclick = () => { const boxes = $$(".univ-row-select"); const selectAll = boxes.some(x => !x.checked); boxes.forEach(x => x.checked = selectAll); $("#bulkSelectAll").textContent = selectAll ? "নির্বাচন বাতিল" : "সব নির্বাচন"; };
    $("#univSearchReset").onclick = () => {
      ["univStartDate", "univEndDate", "univType", "univVillage", "univMobile", "univDelivery", "univPayment"].forEach(id => $("#" + id).value = "");
      universalResults = null;
      $("#univResultCount").textContent = "সার্চের জন্য তথ্য নির্বাচন করুন।";
      $("#birthTbody").innerHTML = birthTableRows(birthRows());
      $("#bulkSelectAll").textContent = "সব নির্বাচন";
    };
  }
  function runUniversalSearch() {
    const start = $("#univStartDate").value, end = $("#univEndDate").value;
    if (start && end && start > end) { toast("শুরুর তারিখ শেষ তারিখের পরে হতে পারে না"); return; }
    const type = $("#univType").value, village = $("#univVillage").value;
    const mobile = $("#univMobile").value.trim().replace(/\s+/g, "");
    const delivery = $("#univDelivery").value, payment = $("#univPayment").value;
    universalResults = birthRows().filter(x =>
      (!start || (x.date || "") >= start) && (!end || (x.date || "") <= end) &&
      (!type || x.type === type) && (!village || x.village === village) &&
      (!mobile || (x.mobile || "").replace(/\s+/g, "").includes(mobile)) &&
      (!delivery || x.delivery === delivery) && (!payment || status(x) === payment)
    ).sort((a,b) => (a.date || "").localeCompare(b.date || ""));
    $("#birthTbody").innerHTML = birthTableRows(universalResults);
    $("#univResultCount").textContent = `মোট ${universalResults.length}টি আবেদন পাওয়া গেছে।`;
  }
  async function bulkUpdateDelivery() {
    if (universalResults === null) { toast("আগে ইউনিভার্সাল সার্চ করুন"); return; }
    const selected = new Set($$(".univ-row-select:checked").map(el => el.value));
    const next = $("#bulkDeliveryValue").value;
    if (!selected.size) { toast("অন্তত একটি আবেদন নির্বাচন করুন"); return; }
    if (!next) { toast("ডেলিভারি অবস্থা নির্বাচন করুন"); return; }
    const previous = births.slice();
    births = births.map(record => selected.has(String(record.id)) ? { ...record, delivery: next } : record);
    try { for (const record of births.filter(x => selected.has(String(x.id)))) await dataStore.saveBirth(record); }
    catch (err) { births = previous; console.error(err); toast(err.message || "ডেলিভারি আপডেট হয়নি"); render(); return; }
    runUniversalSearch();
    $("#bulkDeliveryValue").value = "";
    toast(`${selected.size}টি আবেদনের ডেলিভারি আপডেট হয়েছে`);
  }
  function printUniversalResults() {
    if (universalResults === null) { toast("আগে ইউনিভার্সাল সার্চ করুন"); return; }
    printBirthRows(universalResults, "ইউনিভার্সাল সার্চের ফলাফল");
  }
  function filterBirth() {
    const q = $("#birthSearch").value.toLowerCase(),
      date = $("#birthDateFilter").value;
    const rows = birthRows().filter(
      (x) =>
        (!date || x.date === date) &&
        [x.name, x.applicationNo, x.mobile, x.village]
          .join(" ")
          .toLowerCase()
          .includes(q),
    );
    $("#birthTbody").innerHTML = birthTableRows(rows);
  }
  function printBirth() {
    const date = $("#birthDateFilter").value || today();
    const order = ["নতুন জন্ম নিবন্ধন", "পুনর্মুদ্রণ", "জন্ম নিবন্ধন সংশোধন"];
    const rows = birthRows().filter((x) => x.date === date).sort((a, b) => order.indexOf(a.type) - order.indexOf(b.type));
    printBirthRows(rows, `দৈনিক জন্ম নিবন্ধন তালিকা — ${formatDate(date)}`);
  }
  function printBirthRows(rows, reportTitle) {
    const w = window.open("", "_blank");
    if (!w) {
      toast("পপ-আপ অনুমতি দিন");
      return;
    }
    // Use an absolute same-origin URL and explicitly load Nikosh before opening print dialog.
    const nikoshFontUrl = new URL("./assets/Nikosh.ttf", document.baseURI).href;
    w.document.write(
      `<!doctype html><html lang="bn"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>দৈনিক জন্ম নিবন্ধন রিপোর্ট</title><style>@font-face{font-family:Nikosh;src:url("${nikoshFontUrl}") format("truetype");font-style:normal;font-weight:100 900;font-display:block}@page{size:A4 landscape;margin:.5in}html,body,table,th,td,h2,p{font-family:Nikosh,serif!important}body{color:#111;font-size:13px}h2,p{text-align:center;margin:3px}table{width:auto;max-width:100%;table-layout:auto;border-collapse:collapse;margin:15px auto 0}th,td{border:1px solid #444;padding:5px 7px;font-size:12px;white-space:nowrap}th{background:#eee}td:last-child{white-space:normal;max-width:180px}</style></head><body><h2>মনির ডিজিটাল সেন্টার</h2><p>${esc(reportTitle)}</p><table><thead><tr><th>ক্রম</th><th>গ্রাহক</th><th>জন্ম তারিখ</th><th>আবেদন নম্বর</th><th>আবেদনের ধরন</th><th>মোবাইল</th><th>এলাকা</th><th>পেমেন্ট</th><th>মন্তব্য</th></tr></thead><tbody>${rows.map((x, i) => `<tr><td>${i + 1}</td><td>${esc(x.name)}</td><td>${esc(formatDate(x.dob))}</td><td>${esc(x.applicationNo)}</td><td>${esc(x.type)}</td><td>${esc(x.mobile)}</td><td>${esc(x.village)}</td><td>${status(x)}</td><td>${esc(x.comment)}</td></tr>`).join("") || '<tr><td colspan="9">কোনো আবেদন নেই</td></tr>'}</tbody></table><script>window.addEventListener('load',async()=>{try{await document.fonts.load('12px Nikosh');await document.fonts.ready;}catch(e){console.error('Nikosh font load failed',e);}setTimeout(()=>window.print(),350);});<\/script></body></html>`,
    );
    w.document.close();
  }
  function bindCustomers() {
    const input = $("#customerSearch");
    input.oninput = () => {
      const q = input.value.toLowerCase();
      $("#customerBody").innerHTML = customerRows(customerGroups().filter((x) => `${x.name} ${x.mobile}`.toLowerCase().includes(q)));
    };
    $("#customerBody").addEventListener("click", (event) => {
      const button = event.target.closest("[data-customer-key]");
      if (button) openCustomerHistory(decodeURIComponent(button.dataset.customerKey));
    });
    const modal = $("#customerHistoryModal");
    const close = () => { modal.classList.remove("open"); modal.setAttribute("aria-hidden", "true"); document.body.classList.remove("customer-history-open"); };
    $("#customerHistoryClose").onclick = close;
    modal.addEventListener("click", (event) => { if (event.target === modal) close(); });
    document.addEventListener("keydown", function closeHistoryOnEscape(event) {
      if (event.key === "Escape" && modal.classList.contains("open")) { close(); document.removeEventListener("keydown", closeHistoryOnEscape); }
    });
  }
  function bindReport() {
    const update = () =>
      ($("#reportOutput").innerHTML = reportContent(
        $("#reportDate").value || today(),
      ));
    const updateDailyIncome = () => {
      $("#dailyIncomeOutput").innerHTML = dailyIncomeTable($("#incomeDateSearch").value);
    };
    $("#reportDate").onchange = update;
    $("#reportPrint").onclick = () => window.print();
    $("#incomeDateSearch").onchange = updateDailyIncome;
    $("#incomeDateClear").onclick = () => {
      $("#incomeDateSearch").value = "";
      updateDailyIncome();
    };
    update();
    updateDailyIncome();
  }
  function bindSettings() {
    $("#exportData").onclick = async () => {
      const btn = $("#exportData"); btn.disabled = true;
      try {
        const data = await dataStore.loadAll();
        const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
        const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
        a.download = `mdc-supabase-backup-${today()}.json`; a.click();
        URL.revokeObjectURL(a.href); toast("Supabase ডেটার ব্যাকআপ ডাউনলোড হয়েছে");
      } catch (err) { console.error(err); toast(err.message || "ব্যাকআপ তৈরি করা যায়নি"); }
      finally { btn.disabled = false; }
    };
    $("#importData").onchange = async (e) => {
      const f = e.target.files[0];
      if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (
          !Array.isArray(d.births) ||
          !Array.isArray(d.services) ||
          !Array.isArray(d.orders) ||
          !Array.isArray(d.accounts)
        )
          throw Error();
        if (!confirm("ব্যাকআপের রেকর্ডগুলো Supabase-এ যোগ/আপডেট হবে। বিদ্যমান অন্য রেকর্ড মুছে ফেলা হবে না। চালিয়ে যাবেন?")) return;
        await dataStore.importAll(d);
        const latest = await dataStore.loadAll();
        births = latest.births; services = latest.services; orders = latest.orders; accounts = latest.accounts;
        toast("ব্যাকআপের তথ্য Supabase-এ সংরক্ষিত হয়েছে"); render();
      } catch (err) {
        console.error("Backup import failed", err);
        toast(err instanceof SyntaxError ? "ব্যাকআপ ফাইলটি সঠিক নয়" : (err.message || "ব্যাকআপ Import করা যায়নি"));
      } finally { e.target.value = ""; }
    };
  }
  document.addEventListener("click", async (e) => {
    const go = e.target.closest("[data-go]");
    if (go) {
      setPage(go.dataset.go);
      return;
    }
    const navBtn = e.target.closest("[data-page]");
    if (navBtn) {
      setPage(navBtn.dataset.page);
      return;
    }
    const eb = e.target.closest("[data-edit-birth]");
    if (eb) {
      const record = births.find((x) => x.id === eb.dataset.editBirth);
      page = "birth";
      editingBirth = record;
      render();
      return;
    }
    const db = e.target.closest("[data-del-birth]");
    if (db && confirm("এই আবেদনটি মুছে ফেলবেন?")) {
      try { await dataStore.deleteBirth(db.dataset.delBirth); births = births.filter((x) => x.id !== db.dataset.delBirth); render(); toast("আবেদন Supabase থেকে মুছে ফেলা হয়েছে"); }
      catch (err) { console.error(err); toast(err.message || "আবেদন মুছতে পারিনি"); }
      return;
    }
    const ds = e.target.closest("[data-del-service]");
    if (ds) {
      const previous = services.slice(); services.splice(Number(ds.dataset.delService), 1);
      try { await dataStore.saveServices(services); render(); toast("সেবা মুছে ফেলা হয়েছে"); }
      catch (err) { services = previous; console.error(err); toast(err.message || "সেবা মুছতে পারিনি"); }
      return;
    }
    const eo = e.target.closest("[data-edit-order]");
    if (eo) {
      const record = orders.find((x) => x.id === eo.dataset.editOrder);
      page = "orders";
      editingOrder = record;
      render();
      return;
    }
    const doo = e.target.closest("[data-del-order]");
    if (doo && confirm("কাজটি মুছে ফেলবেন?")) {
      try { await dataStore.deleteOrder(doo.dataset.delOrder); orders = orders.filter((x) => x.id !== doo.dataset.delOrder); render(); toast("কাজ মুছে ফেলা হয়েছে"); }
      catch (err) { console.error(err); toast(err.message || "কাজ মুছতে পারিনি"); }
      return;
    }
    const da = e.target.closest("[data-del-account]");
    if (da && confirm("হিসাবটি মুছে ফেলবেন?")) {
      try { await dataStore.deleteAccount(da.dataset.delAccount); accounts = accounts.filter((x) => x.id !== da.dataset.delAccount); render(); toast("হিসাব মুছে ফেলা হয়েছে"); }
      catch (err) { console.error(err); toast(err.message || "হিসাব মুছতে পারিনি"); }
      return;
    }
  });
  document.addEventListener("submit", async (e) => {
    if (e.target.id === "serviceForm") {
      e.preventDefault();
      const name = new FormData(e.target).get("service").trim();
      if (name && !services.includes(name)) {
        const previous = services.slice(); services.push(name);
        try { await dataStore.saveServices(services); render(); toast("সেবা Supabase-এ যোগ হয়েছে"); }
        catch (err) { services = previous; console.error(err); toast(err.message || "সেবা যোগ করা যায়নি"); }
      }
      return;
    }
    if (e.target.id === "orderForm") {
      e.preventDefault();
      const fd = new FormData(e.target),
        rec = {
          id: editingOrder?.id || crypto.randomUUID(),
          date: fd.get("date"),
          name: fd.get("name").trim(),
          mobile: fd.get("mobile").trim(),
          service: fd.get("service"),
          total: Number(fd.get("total")),
          paid: Number(fd.get("paid")),
          comment: fd.get("comment").trim(),
        };
      if (rec.total < 0 || rec.paid < 0) {
        toast("টাকার পরিমাণ সঠিক দিন");
        return;
      }
      const previous = orders.slice();
      if (editingOrder) orders = orders.map((x) => (x.id === rec.id ? rec : x));
      else orders.push(rec);
      try { await dataStore.saveOrder(rec); editingOrder = null; render(); toast("কাজ Supabase-এ সংরক্ষণ হয়েছে"); }
      catch (err) { orders = previous; console.error(err); toast(err.message || "কাজ সংরক্ষণ হয়নি"); }
      return;
    }
    if (e.target.id === "accountForm") {
      e.preventDefault();
      const fd = new FormData(e.target);
      const rec = { id: crypto.randomUUID(), date: fd.get("date"), type: fd.get("type"), category: fd.get("category").trim(), amount: Number(fd.get("amount")), note: fd.get("note").trim() };
      if (!Number.isFinite(rec.amount) || rec.amount <= 0) { toast("সঠিক টাকার পরিমাণ দিন"); return; }
      try { await dataStore.saveAccount(rec); accounts.push(rec); render(); toast("হিসাব Supabase-এ সংরক্ষণ হয়েছে"); }
      catch (err) { console.error(err); toast(err.message || "হিসাব সংরক্ষণ হয়নি"); }
    }
  });
  $("#menuToggle").onclick = () => $("#sidebar").classList.toggle("open");
  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", () =>
      navigator.serviceWorker.register("./service-worker.js").catch(() => {}),
    );
  }
  (async () => {
    try {
      const data = await dataStore.loadAll();
      births = data.births; orders = data.orders; accounts = data.accounts; services = data.services;
      if (!services.length) services = DEFAULT_SERVICES.slice();
      render();
    } catch (err) {
      console.error("Supabase business data load failed", err);
      $("#pageContent").innerHTML = `<div class="panel"><h2>ডেটাবেস থেকে তথ্য লোড করা যায়নি</h2><p>ইন্টারনেট, Supabase SQL Migration এবং আপনার অ্যাকাউন্টের Permission পরীক্ষা করুন।</p><p>${esc(err.message || "Unknown error")}</p><button class="btn btn-primary" onclick="location.reload()">আবার চেষ্টা করুন</button></div>`;
    }
  })();
});
