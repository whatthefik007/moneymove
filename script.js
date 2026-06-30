// ==========================================
// 1. INITIAL STATES & LOCALSTORAGE (SAFE WRAPPER)
// ==========================================
// บางเบราว์เซอร์บนมือถือจะบล็อก localStorage เวลาเปิดไฟล์ผ่าน file://
// หรือโหมด Private/Incognito ทำให้ localStorage.getItem/setItem โยน error
// ถ้าไม่ครอบ try/catch ตรงนี้ ทั้งไฟล์ script.js จะหยุดทำงานทันที
// (ทุกฟังก์ชันด้านล่าง เช่น openAdd, saveTransaction จะไม่ถูกประกาศเลย
// ทำให้กดปุ่มอะไรก็ไม่ทำงาน)
let storageAvailable = true;
const memoryStore = {};

function safeGet(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    storageAvailable = false;
    return memoryStore[key] !== undefined ? memoryStore[key] : fallback;
  }
}

function safeSet(key, value) {
  memoryStore[key] = value;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    storageAvailable = false;
  }
}

let tx = safeGet("mm_pro_tx", []);

let profile = safeGet("mm_pro_profile", {
  name: "MoneyMove",
  budget: 200,
  salary: 0
});

let goal = safeGet("mm_pro_goal", {
  name: "ยังไม่มีเป้าหมาย",
  target: 0,
  saved: 0
});

let wallets = safeGet("mm_pro_wallets", [
  { name: "เงินสด", icon: "💵" },
  { name: "ธนาคาร", icon: "🏦" },
  { name: "พร้อมเพย์", icon: "📱" },
  { name: "เงินออม", icon: "💰" }
]);

let categoryBudgets = safeGet("mm_pro_category_budgets", []);

let currentType = "income";
let period = "day";

// ตั้งค่าเวลาปัจจุบันในฟอร์มเริ่มต้น
document.getElementById("date").valueAsDate = new Date();
document.getElementById("time").value = new Date().toTimeString().slice(0, 5);

// ==========================================
// 2. CORE UTILITIES
// ==========================================
function saveAll() {
  safeSet("mm_pro_tx", tx);
  safeSet("mm_pro_profile", profile);
  safeSet("mm_pro_goal", goal);
  safeSet("mm_pro_wallets", wallets);
  safeSet("mm_pro_category_budgets", categoryBudgets);
}

function money(n) {
  return "฿" + Number(n || 0).toLocaleString("th-TH");
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function toggleDark() {
  document.body.classList.toggle("dark");
}

function categoryIcon(category) {
  const icons = {
    "อาหาร": "🍔",
    "เดินทาง": "🚕",
    "ช้อปปิ้ง": "🛍️",
    "บิล": "💡",
    "สุขภาพ": "💊",
    "เงินเดือน": "💰",
    "ออมเงิน": "🎯",
    "กาแฟ": "☕",
    "อื่น ๆ": "✨"
  };
  return icons[category] || "✨";
}

// ==========================================
// 3. DIALOGS & SHEET MANAGEMENT
// ==========================================
function openSheet(id) {
  document.getElementById("overlay").classList.add("show");
  document.querySelectorAll(".sheet").forEach(sheet => sheet.classList.remove("show"));
  document.getElementById(id).classList.add("show");

  renderWalletSelect();
  renderWalletList();
  renderCategoryBudgetList();

  if (id === 'budgetSheet') {
    document.getElementById("budgetInput").value = profile.budget;
  }
  if (id === 'profileSheet') {
    document.getElementById("nameInput").value = profile.name || "";
    document.getElementById("salaryInput").value = profile.salary || "";
  }
  if (id === 'goalSheet') {
    document.getElementById("goalInput").value = goal.name !== "ยังไม่มีเป้าหมาย" ? goal.name : "";
    document.getElementById("goalTargetInput").value = goal.target || "";
    document.getElementById("goalSavedInput").value = goal.saved || "";
  }
}

function closeSheets() {
  document.getElementById("overlay").classList.remove("show");
  document.querySelectorAll(".sheet").forEach(sheet => sheet.classList.remove("show"));
}

function openAdd() {
  document.getElementById("editId").value = "";
  document.getElementById("sheetTitle").innerText = "เพิ่มรายการ";
  document.getElementById("detail").value = "";
  document.getElementById("amount").value = "";
  document.getElementById("note").value = "";
  document.getElementById("date").valueAsDate = new Date();
  document.getElementById("time").value = new Date().toTimeString().slice(0, 5);
  setType("income");
  openSheet("addSheet");
}

function setType(type) {
  currentType = type;
  document.getElementById("incomeBtn").classList.toggle("active", type === "income");
  document.getElementById("expenseBtn").classList.toggle("active", type === "expense");
}

function setPeriod(p) {
  period = p;
  ["day", "week", "month", "year"].forEach(item => {
    const tab = document.getElementById(item + "Tab");
    if (tab) tab.classList.toggle("active", item === p);
  });
  render();
}

// ==========================================
// 4. DATA ACTIONS & TRANSACTIONS
// ==========================================
function saveTransaction() {
  const editId = document.getElementById("editId").value;
  const date = document.getElementById("date").value;
  const time = document.getElementById("time").value;
  const wallet = document.getElementById("walletSelect").value;
  const category = document.getElementById("category").value;
  let detail = document.getElementById("detail").value.trim();
  const amount = Number(document.getElementById("amount").value);
  const note = document.getElementById("note").value.trim();

  if (!amount || amount <= 0) {
    alert("กรุณากรอกจำนวนเงินให้ถูกต้อง");
    return;
  }

  if (!detail) detail = category;

  const data = {
    id: editId ? Number(editId) : Date.now(),
    type: currentType,
    date: date || today(),
    time,
    wallet,
    category,
    detail,
    amount,
    note
  };

  if (editId) {
    tx = tx.map(item => item.id === data.id ? data : item);
  } else {
    tx.unshift(data);
  }

  saveAll();
  closeSheets();
  render();
}

function editItem(id) {
  const item = tx.find(row => row.id === id);
  if (!item) return;

  document.getElementById("editId").value = item.id;
  document.getElementById("sheetTitle").innerText = "แก้ไขรายการ";
  document.getElementById("date").value = item.date;
  document.getElementById("time").value = item.time || "12:00";
  document.getElementById("category").value = item.category;
  document.getElementById("detail").value = item.detail;
  document.getElementById("amount").value = item.amount;
  document.getElementById("note").value = item.note || "";

  setType(item.type);
  renderWalletSelect();
  document.getElementById("walletSelect").value = item.wallet;

  openSheet("addSheet");
}

function deleteItem(id) {
  if (!confirm("ลบรายการนี้ใช่ไหม?")) return;
  tx = tx.filter(item => item.id !== id);
  saveAll();
  render();
}

function clearAll() {
  if (tx.length === 0) return;
  if (!confirm("ล้างรายการทั้งหมดใช่ไหม?")) return;

  tx = [];
  saveAll();
  render();
}

function saveBudget() {
  const budget = Number(document.getElementById("budgetInput").value);
  if (budget <= 0) return alert("กรุณากรอกงบให้ถูกต้อง");

  profile.budget = budget;
  saveAll();
  closeSheets();
  render();
}

function saveGoal() {
  const name = document.getElementById("goalInput").value.trim();
  const target = Number(document.getElementById("goalTargetInput").value);
  const saved = Number(document.getElementById("goalSavedInput").value) || 0;

  if (!name || target <= 0) return alert("กรุณากรอกเป้าหมายให้ครบ");

  goal = { name, target, saved };
  saveAll();
  closeSheets();
  render();
}

function saveProfile() {
  const name = document.getElementById("nameInput").value.trim();
  const salary = Number(document.getElementById("salaryInput").value) || 0;

  if (!name) return alert("กรุณากรอกชื่อก่อนนะครับ");

  profile.name = name;
  profile.salary = salary;

  saveAll();
  closeSheets();
  render();
}

// ==========================================
// 5. WALLET & CATEGORY BUDGET MANAGEMENTS
// ==========================================
function addWallet() {
  const icon = document.getElementById("walletIcon").value;
  const name = document.getElementById("walletName").value.trim();

  if (!name) return alert("กรอกชื่อกระเป๋าเงินก่อนนะครับ");
  if (wallets.some(w => w.name === name)) return alert("มีกระเป๋านี้แล้ว");

  wallets.push({ name, icon });
  document.getElementById("walletName").value = "";

  saveAll();
  render();
}

function deleteWallet(name) {
  if (tx.some(item => item.wallet === name)) {
    return alert("ลบไม่ได้ เพราะมีรายการที่ใช้ Wallet นี้อยู่");
  }
  if (!confirm("ลบ Wallet นี้ใช่ไหม?")) return;

  wallets = wallets.filter(w => w.name !== name);
  saveAll();
  render();
}

function saveCategoryBudget() {
  const category = document.getElementById("catBudgetName").value;
  const amount = Number(document.getElementById("catBudgetAmount").value);

  if (amount <= 0) return alert("กรอกงบหมวดให้ถูกต้อง");

  const existing = categoryBudgets.find(item => item.category === category);
  if (existing) {
    existing.amount = amount;
  } else {
    categoryBudgets.push({ category, amount });
  }

  document.getElementById("catBudgetAmount").value = "";

  saveAll();
  render();
}

// ==========================================
// 6. FILTERING & MATH LOGIC
// ==========================================
function inPeriod(item) {
  const date = new Date(item.date);
  const now = new Date();

  if (period === "day") return item.date === today();

  if (period === "week") {
    const start = new Date(now);
    start.setDate(now.getDate() - now.getDay());
    start.setHours(0, 0, 0, 0);

    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    end.setHours(23, 59, 59, 999);

    return date >= start && date <= end;
  }

  if (period === "month") {
    return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
  }

  if (period === "year") {
    return date.getFullYear() === now.getFullYear();
  }

  return true;
}

function isThisMonth(item) {
  const date = new Date(item.date);
  const now = new Date();
  return date.getMonth() === now.getMonth() && date.getFullYear() === now.getFullYear();
}

function walletBalance(name) {
  let total = 0;
  tx.forEach(item => {
    if (item.wallet === name) {
      total += item.type === "income" ? item.amount : -item.amount;
    }
  });
  return total;
}

function getCategoryExpense(category) {
  return tx
    .filter(item => item.type === "expense" && item.category === category && isThisMonth(item))
    .reduce((sum, item) => sum + item.amount, 0);
}

// ==========================================
// 7. RENDERING UI FUNCTIONS
// ==========================================
function renderWalletSelect() {
  const select = document.getElementById("walletSelect");
  if (!select) return;
  select.innerHTML = wallets.map(wallet => `
    <option value="${wallet.name}">${wallet.icon} ${wallet.name}</option>
  `).join("");
}

function renderWalletList() {
  const walletList = document.getElementById("walletList");
  if (!walletList) return;

  walletList.innerHTML = wallets.map(wallet => `
    <div class="wallet-row">
      <span>${wallet.icon} ${wallet.name}</span>
      <div>
        <b>${money(walletBalance(wallet.name))}</b>
        <button class="small-btn" onclick="deleteWallet('${wallet.name}')">ลบ</button>
      </div>
    </div>
  `).join("");
}

function renderCategoryBudgetList() {
  const box = document.getElementById("categoryBudgetList");
  if (!box) return;

  if (categoryBudgets.length === 0) {
    box.innerHTML = `<div class="empty">ยังไม่มีงบรายหมวด</div>`;
    return;
  }

  box.innerHTML = categoryBudgets.map(item => {
    const spent = getCategoryExpense(item.category);
    const percent = item.amount > 0 ? Math.min((spent / item.amount) * 100, 100) : 0;

    let color = "#22c55e";
    if (percent >= 90) color = "#ef4444";
    else if (percent >= 60) color = "#f59e0b";

    return `
      <div class="category-budget-card">
        <div class="category-budget-top">
          <div class="category-budget-title">
            ${categoryIcon(item.category)} ${item.category}
          </div>
        </div>
        <div class="category-budget-meta">
          ใช้แล้ว ${money(spent)} / ${money(item.amount)} (${Math.round(percent)}%)
        </div>
        <div class="category-budget-bar">
          <div style="width:${percent}%; background:${color};"></div>
        </div>
      </div>
    `;
  }).join("");
}

function updateBudgetRing(percent) {
  const ring = document.getElementById("budgetRing");
  if (!ring) return;
  const max = 302;
  const offset = max - (max * percent / 100);

  ring.style.strokeDashoffset = offset;

  if (percent < 60) {
    ring.style.stroke = "#22c55e";
  } else if (percent < 90) {
    ring.style.stroke = "#f59e0b";
  } else {
    ring.style.stroke = "#ef4444";
  }
}

function updateHealthScore(todayExpense, totalIncome, totalExpense) {
  let score = 100;

  if (tx.length === 0) {
    score = 95;
  } else {
    if (todayExpense > profile.budget) score -= 25;
    if (totalExpense > totalIncome && totalIncome > 0) score -= 20;

    const overBudgetCategories = categoryBudgets.filter(item => {
      const spent = getCategoryExpense(item.category);
      return spent > item.amount;
    }).length;

    score -= overBudgetCategories * 5;

    if (goal.target > 0 && goal.saved < goal.target * 0.25) score -= 8;
    if (tx.length >= 10) score += 3;
  }

  score = Math.max(20, Math.min(100, score));
  document.getElementById("healthScore").innerText = score;
}

function updateCoach(left, todayExpense, totalIncome, totalExpense) {
  const coach = document.getElementById("coach");
  if (!coach) return;

  if (tx.length === 0) {
    coach.innerText = "เริ่มบันทึกรายการแรกของคุณได้เลย";
    return;
  }

  const overCategory = categoryBudgets.find(item => {
    const spent = getCategoryExpense(item.category);
    return spent > item.amount;
  });

  if (overCategory) {
    coach.innerText = "เดือนนี้หมวด " + overCategory.category + " ใช้เกินงบแล้ว ลองควบคุมเพิ่มอีกนิดนะ";
    return;
  }

  if (left < 0) {
    coach.innerText = "วันนี้คุณใช้เกินงบแล้ว " + money(Math.abs(left)) + " ลองลดรายจ่ายเล็ก ๆ น้อย ๆ ดูนะ";
    return;
  }

  if (todayExpense === 0) {
    coach.innerText = "วันนี้ยังไม่มีรายจ่าย เริ่มต้นวันได้ดีมาก";
    return;
  }

  if (left <= profile.budget * 0.2) {
    coach.innerText = "วันนี้เหลืองบน้อยแล้ว เหลืออีก " + money(left) + " ใช้อย่างระวังนะ";
    return;
  }

  if (totalIncome > totalExpense) {
    coach.innerText = "วันนี้คุณยังเหลืองบอีก " + money(left) + " และภาพรวมยังเป็นบวก";
    return;
  }

  coach.innerText = "วันนี้คุณยังเหลืองบอีก " + money(left);
}

function renderSummary(data) {
  let periodIncome = 0;
  let periodExpense = 0;

  data.forEach(item => {
    if (item.type === "income") {
      periodIncome += item.amount;
    } else {
      periodExpense += item.amount;
    }
  });

  document.getElementById("pIncome").innerText = money(periodIncome);
  document.getElementById("pExpense").innerText = money(periodExpense);
  document.getElementById("pBalance").innerText = money(periodIncome - periodExpense);
  document.getElementById("pCount").innerText = data.length;
}

function renderTransactions(data) {
  const list = document.getElementById("list");
  if (!list) return;

  if (data.length === 0) {
    list.innerHTML = `<div class="empty">ยังไม่มีรายการ<br>กด ＋ เพื่อเพิ่มรายการแรก</div>`;
    return;
  }

  list.innerHTML = data.map(item => `
    <div class="transaction-item">
      <div class="transaction-row">
        <div class="transaction-left">
          <div class="transaction-icon">${categoryIcon(item.category)}</div>
          <div>
            <div class="transaction-title">${item.detail}</div>
            <div class="transaction-meta">
              ${item.category} • ${item.wallet} • ${item.date} ${item.time || ""}
            </div>
          </div>
        </div>

        <div>
          <div class="transaction-money ${item.type === "income" ? "green" : "red"}">
            ${item.type === "income" ? "+" : "-"}${money(item.amount)}
          </div>
          <div class="transaction-actions">
            <button class="small-btn" onclick="editItem(${item.id})">แก้</button>
            <button class="small-btn" onclick="deleteItem(${item.id})">ลบ</button>
          </div>
        </div>
      </div>
      ${item.note ? `<div class="transaction-note">📝 ${item.note}</div>` : ""}
    </div>
  `).join("");
}

// ==========================================
// 8. MASTER RENDER SYSTEM
// ==========================================
function render() {
  renderWalletSelect();
  renderWalletList();
  renderCategoryBudgetList();

  document.getElementById("profileName").innerText = profile.name;

  let totalIncome = 0;
  let totalExpense = 0;
  let todayExpense = 0;

  tx.forEach(item => {
    if (item.type === "income") {
      totalIncome += item.amount;
    } else {
      totalExpense += item.amount;
      if (item.date === today()) {
        todayExpense += item.amount;
      }
    }
  });

  document.getElementById("income").innerText = money(totalIncome);
  document.getElementById("expense").innerText = money(totalExpense);
  document.getElementById("balance").innerText = money(totalIncome - totalExpense);

  document.getElementById("budgetText").innerText = money(profile.budget);
  document.getElementById("spentText").innerText = "ใช้แล้ว " + money(todayExpense);

  const left = profile.budget - todayExpense;
  document.getElementById("leftText").innerText = left >= 0 ? "เหลือ " + money(left) : "เกินงบ " + money(Math.abs(left));

  const budgetPercent = profile.budget > 0 ? Math.min((todayExpense / profile.budget) * 100, 100) : 0;
  document.getElementById("budgetPercent").innerText = Math.round(budgetPercent) + "%";
  updateBudgetRing(budgetPercent);

  const goalPercent = goal.target > 0 ? Math.min((goal.saved / goal.target) * 100, 100) : 0;
  document.getElementById("goalName").innerText = goal.name;
  document.getElementById("goalSaved").innerText = "เก็บแล้ว " + money(goal.saved);
  document.getElementById("goalTarget").innerText = "เป้าหมาย " + money(goal.target);
  document.getElementById("goalBar").style.width = goalPercent + "%";

  let data = tx.filter(inPeriod);
  const keyword = document.getElementById("searchInput").value.toLowerCase().trim();

  if (keyword) {
    data = data.filter(item =>
      item.detail.toLowerCase().includes(keyword) ||
      item.category.toLowerCase().includes(keyword) ||
      item.wallet.toLowerCase().includes(keyword) ||
      (item.note || "").toLowerCase().includes(keyword)
    );
  }

  document.getElementById("listTitle").innerText = {
    day: "รายการวันนี้",
    week: "รายการสัปดาห์นี้",
    month: "รายการเดือนนี้",
    year: "รายการปีนี้"
  }[period];

  renderSummary(data);
  renderTransactions(data);
  updateCoach(left, todayExpense, totalIncome, totalExpense);
  updateHealthScore(todayExpense, totalIncome, totalExpense);
}

// สั่งรันแอปครั้งแรก
render();

if (!storageAvailable) {
  console.warn("localStorage ใช้งานไม่ได้ในโหมดนี้ ข้อมูลจะหายเมื่อปิดหน้าเว็บ");
}

// ==========================================
// 9. SPLASH SCREEN LIFECYCLE
// ==========================================
window.addEventListener("load", function () {
  setTimeout(function () {
    const splash = document.getElementById("splash");
    if (splash) {
      splash.classList.add("hide");
    }
  }, 1300);
});