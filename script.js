const RANKS = [
    { minLevel: 50, title: "LEGENDARY WARRIOR" },
    { minLevel: 30, title: "ELITE CHAMPION" },
    { minLevel: 20, title: "BATTLE HARDENED" },
    { minLevel: 15, title: "VETERAN FIGHTER" },
    { minLevel: 10, title: "SKILLED WARRIOR" },
    { minLevel: 7,  title: "RISING FIGHTER" },
    { minLevel: 5,  title: "APPRENTICE" },
    { minLevel: 3,  title: "INITIATE" },
    { minLevel: 1,  title: "FRESH RECRUIT" },
];

function getHeroTitle(lvl) {
    const found = RANKS.find((r) => lvl >= r.minLevel);
    return found ? found.title : "FRESH RECRUIT";
}

function safeParseJSON(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

function playSound(id) {
    const audio = document.getElementById(id);
    if (!audio || typeof audio.play !== "function") return;
    const playPromise = audio.play();
    if (playPromise && typeof playPromise.catch === "function") {
        playPromise.catch(() => {});
    }
}

// ── DAILY RESET & CORE STATE ──────────────────────────

const today = new Date().toDateString();
const lastDate = localStorage.getItem("lastDate");

if (today !== lastDate) {
    localStorage.setItem("xp", "0");
    localStorage.setItem("lastDate", today);
    localStorage.removeItem("doneTasks");
}

let xp = Math.max(0, parseInt(localStorage.getItem("xp"), 10) || 0);
let level = Math.max(1, parseInt(localStorage.getItem("level"), 10) || 1);
let doneTasks = safeParseJSON("doneTasks", []);
let unlockedAchievements = safeParseJSON("achievements", []);
let bossState = safeParseJSON("bossState", null);
let defeatedBosses = safeParseJSON("defeatedBosses", []);
let spendableXP = Math.max(0, parseInt(localStorage.getItem("spendableXP"), 10) || 0);
let purchaseHistory = safeParseJSON("purchaseHistory", []);

const xpDisplay = document.getElementById("xp");
const levelDisplay = document.getElementById("level");
const xpFill = document.getElementById("xp-fill");

function awardXP(amount) {
    const numericXP = Math.max(0, Number(amount) || 0);
    if (numericXP === 0) return;

    xp += numericXP;
    spendableXP += numericXP;
    saveShopState();

    let leveledUp = false;
    while (xp >= 100) {
        xp -= 100;
        level += 1;
        leveledUp = true;
    }

    if (leveledUp) {
        playSound("levelSound");
        showLevelUp(level);
    }
}

function updateUI() {
    if (xpDisplay) xpDisplay.textContent = xp;
    if (levelDisplay) levelDisplay.textContent = level;
    if (xpFill) xpFill.style.width = `${Math.min(Math.max(xp, 0), 100)}%`;

    localStorage.setItem("xp", String(xp));
    localStorage.setItem("level", String(level));

    const rankEl = document.getElementById("sidebar-rank");
    const lvlEl = document.getElementById("sidebar-lvl");
    if (rankEl) rankEl.textContent = getHeroTitle(level);
    if (lvlEl) lvlEl.textContent = `LVL ${level}`;

    checkAchievements();
    saveXPHistory();
}

const taskButtons = document.querySelectorAll(".task");
taskButtons.forEach((btn, index) => {
    if (doneTasks.includes(index)) {
        markTaskDone(btn);
    }

    btn.addEventListener("click", () => {
        if (btn.classList.contains("done")) return;

        markTaskDone(btn);
        doneTasks.push(index);
        localStorage.setItem("doneTasks", JSON.stringify(doneTasks));

        playSound("xpSound");
        awardXP(btn.dataset.xp);
        dealBossDamage(index);
        updateUI();
    });
});

function markTaskDone(btn) {
    btn.classList.add("done");
    btn.disabled = true;
    if (!btn.textContent.startsWith("✅ ")) {
        btn.textContent = `✅ ${btn.textContent}`;
    }
}

// ── ACHIEVEMENTS ──────────────────────────────────────

const ACHIEVEMENTS = [
    { id: "first_task",     icon: "⚡",  name: "First Blood",  desc: "Complete your first task",        check: () => doneTasks.length >= 1 },
    { id: "all_tasks",      icon: "👑",  name: "Grind King",   desc: "Complete all tasks in one day",   check: () => taskButtons.length > 0 && doneTasks.length >= taskButtons.length },
    { id: "level2",         icon: "⚔️", name: "Level Up",     desc: "Reach Level 2",                   check: () => level >= 2 },
    { id: "level5",         icon: "🔥",  name: "On Fire",      desc: "Reach Level 5",                   check: () => level >= 5 },
    { id: "level10",        icon: "💀",  name: "Unstoppable",  desc: "Reach Level 10",                  check: () => level >= 10 },
    { id: "coding_done",    icon: "💻",  name: "Hacker",       desc: "Complete the Coding task",        check: () => doneTasks.includes(3) },
    { id: "taekwondo_done", icon: "🥋",  name: "Warrior",      desc: "Complete Taekwondo",              check: () => doneTasks.includes(2) },
    { id: "early_bird",     icon: "🌅",  name: "Early Bird",   desc: "Complete Morning Walk",           check: () => doneTasks.includes(0) },
    { id: "boss_slayer",    icon: "💀",  name: "Boss Slayer",  desc: "Defeat your first boss",          check: () => defeatedBosses.length >= 1 },
];

function showToast(message) {
    const container = document.getElementById("toast-container");
    if (!container) return;
    const toast = document.createElement("div");
    toast.className = "toast";
    toast.textContent = message;
    container.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function checkAchievements() {
    let changed = false;
    ACHIEVEMENTS.forEach((achievement) => {
        if (unlockedAchievements.includes(achievement.id)) return;
        if (achievement.check()) {
            unlockedAchievements.push(achievement.id);
            changed = true;
            showToast(`🏆 ${achievement.name} — ${achievement.desc}`);
        }
    });

    if (changed) {
        localStorage.setItem("achievements", JSON.stringify(unlockedAchievements));
    }
    renderAchievements();
}

function renderAchievements() {
    const grid = document.getElementById("achievements-grid");
    if (!grid) return;
    grid.innerHTML = "";

    ACHIEVEMENTS.forEach((achievement) => {
        const isUnlocked = unlockedAchievements.includes(achievement.id);
        const card = document.createElement("div");
        card.className = `achievement-card ${isUnlocked ? "unlocked" : "locked"}`;
        card.innerHTML = `
            <div class="achievement-icon">${achievement.icon}</div>
            <div class="achievement-name">${achievement.name}</div>
            <div class="achievement-desc">${isUnlocked ? achievement.desc : "???"}</div>
        `;
        grid.appendChild(card);
    });
}

// ── BOSS BATTLE ───────────────────────────────────────

const BOSSES = [
    { id: "sloth",     emoji: "🦥", name: "Lord of Laziness",      desc: "Defeat laziness by moving your body",   hp: 100, reward: 150,  damageFrom: [0, 1, 4, 5, 6, 7] },
    { id: "ignorance", emoji: "📖", name: "The Ignorance Dragon",  desc: "Slay ignorance with knowledge",         hp: 150, reward: 200,  damageFrom: [3, 4] },
    { id: "weakness",  emoji: "💀", name: "Weakness Demon",        desc: "Destroy weakness through combat",       hp: 200, reward: 300,  damageFrom: [1, 2, 5] },
    { id: "final",     emoji: "🔥", name: "The Final Boss",        desc: "Complete ALL tasks to defeat him",      hp: 500, reward: 1000, damageFrom: [0, 1, 2, 3, 4, 5, 6, 7] },
];

const TASK_DAMAGE = [10, 20, 30, 25, 15, 15, 15, 15];

function saveBossState() {
    localStorage.setItem("bossState", JSON.stringify(bossState));
    localStorage.setItem("defeatedBosses", JSON.stringify(defeatedBosses));
}

function renderBossPage() {
    renderBossList();
    renderActiveBoss();
}

function renderBossList() {
    const list = document.getElementById("boss-list");
    if (!list) return;
    list.innerHTML = "";

    BOSSES.forEach((boss) => {
        const isDefeated = defeatedBosses.includes(boss.id);
        const isActive = Boolean(bossState && bossState.id === boss.id);
        const div = document.createElement("div");
        div.className = `boss-option${isActive ? " active-boss" : ""}${isDefeated ? " defeated" : ""}`;
        div.innerHTML = `
            <div class="boss-option-emoji">${boss.emoji}</div>
            <div class="boss-option-info">
                <div class="boss-option-name">${boss.name}</div>
                <div class="boss-option-meta">${isDefeated ? "DEFEATED" : boss.desc}</div>
            </div>
            <div class="boss-option-xp">+${boss.reward} XP</div>
        `;
        if (!isDefeated && !isActive) {
            div.addEventListener("click", () => startBoss(boss.id));
        }
        list.appendChild(div);
    });
}

function startBoss(bossId) {
    const boss = BOSSES.find((b) => b.id === bossId);
    if (!boss) return;

    if (bossState && bossState.hp > 0) {
        if (!window.confirm("You have an active boss. Abandon it and start a new one?")) return;
    }

    bossState = { id: boss.id, hp: boss.hp };
    saveBossState();
    renderBossPage();
    showToast(`⚔️ ${boss.name} appeared!`);
}

function renderActiveBoss() {
    const emojiEl = document.getElementById("boss-emoji");
    const nameEl = document.getElementById("boss-name");
    const descEl = document.getElementById("boss-desc");
    const hpText = document.getElementById("boss-hp-text");
    const hpBar = document.getElementById("boss-hp-bar");
    const rewardEl = document.getElementById("boss-reward");
    if (!emojiEl) return;

    if (!bossState) {
        emojiEl.textContent = "👹";
        nameEl.textContent = "NO ACTIVE BOSS";
        descEl.textContent = "Select a boss below to begin";
        hpText.textContent = "— / —";
        hpBar.style.width = "0%";
        rewardEl.textContent = "🏆 REWARD: — XP";
        return;
    }

    const boss = BOSSES.find((b) => b.id === bossState.id);
    if (!boss) return;

    const hpPercent = Math.max(0, Math.min(100, (bossState.hp / boss.hp) * 100));
    emojiEl.textContent = boss.emoji;
    nameEl.textContent = boss.name;
    descEl.textContent = boss.desc;
    hpText.textContent = `${bossState.hp} / ${boss.hp}`;
    hpBar.style.width = `${hpPercent}%`;
    rewardEl.textContent = `🏆 REWARD: ${boss.reward} XP`;
}

function dealBossDamage(taskIndex) {
    if (!bossState) return;
    const boss = BOSSES.find((b) => b.id === bossState.id);
    if (!boss || !boss.damageFrom.includes(taskIndex)) return;

    const damage = TASK_DAMAGE[taskIndex] || 10;
    bossState.hp -= damage;
    const statusEl = document.getElementById("boss-status");

    if (bossState.hp <= 0) {
        bossState = null;
        if (!defeatedBosses.includes(boss.id)) {
            defeatedBosses.push(boss.id);
        }
        saveBossState();
        awardXP(boss.reward);
        checkAchievements();
        showToast(`💀 ${boss.name} DEFEATED! +${boss.reward} XP!`);
        if (statusEl) statusEl.textContent = "💀 BOSS DEFEATED!";
    } else {
        saveBossState();
        if (statusEl) statusEl.textContent = `⚔️ -${damage} damage dealt!`;
        setTimeout(() => {
            if (statusEl) statusEl.textContent = "";
        }, 2000);
    }

    renderBossPage();
}

// ── STATS & XP HISTORY ───────────────────────────────

function saveXPHistory() {
    const todayKey = new Date().toISOString().split("T")[0];
    const history = safeParseJSON("xpHistory", {});
    const todayXP = doneTasks.reduce((sum, idx) => {
        const btn = taskButtons[idx];
        return sum + (btn ? Number(btn.dataset.xp) || 0 : 0);
    }, 0);
    history[todayKey] = todayXP;
    localStorage.setItem("xpHistory", JSON.stringify(history));
}

let xpChart = null;
let currentTab = "week";

document.querySelectorAll(".stats-tab").forEach((btn) => {
    btn.addEventListener("click", (evt) => {
        const tab = btn.dataset.tab;
        if (!tab) return;
        currentTab = tab;
        document.querySelectorAll(".stats-tab").forEach((b) => b.classList.remove("active-tab"));
        evt.currentTarget.classList.add("active-tab");
        renderChart();
    });
});

function renderChart() {
    const canvas = document.getElementById("xpChart");
    if (!canvas || typeof Chart === "undefined") return;

    const history = safeParseJSON("xpHistory", {});
    const labels = [];
    const data = [];
    const now = new Date();

    if (currentTab === "week") {
        for (let i = 6; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            const key = d.toISOString().split("T")[0];
            labels.push(d.toLocaleDateString("en", { weekday: "short" }));
            data.push(history[key] || 0);
        }
    } else if (currentTab === "month") {
        for (let i = 29; i >= 0; i--) {
            const d = new Date(now);
            d.setDate(d.getDate() - i);
            const key = d.toISOString().split("T")[0];
            labels.push(`${d.getDate()}/${d.getMonth() + 1}`);
            data.push(history[key] || 0);
        }
    } else if (currentTab === "year") {
        for (let i = 11; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const monthKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
            labels.push(d.toLocaleDateString("en", { month: "short" }));
            const monthTotal = Object.entries(history).reduce(
                (sum, [date, val]) => (date.startsWith(monthKey) ? sum + Number(val || 0) : sum),
                0
            );
            data.push(monthTotal);
        }
    }

    if (xpChart) {
        xpChart.destroy();
    }

    const ctx = canvas.getContext("2d");
    xpChart = new Chart(ctx, {
        type: "bar",
        data: {
            labels,
            datasets: [{
                label: "XP Earned",
                data,
                backgroundColor: data.map((v) => (v > 0 ? "rgba(255, 211, 0, 0.75)" : "rgba(128, 128, 128, 0.12)")),
                borderColor: data.map((v) => (v > 0 ? "#FFD300" : "rgba(128, 128, 128, 0.25)")),
                borderWidth: 2,
                borderRadius: 6,
            }],
        },
        options: {
            responsive: true,
            plugins: {
                legend: { display: false },
                tooltip: {
                    callbacks: {
                        label: (context) => `${context.parsed.y} XP`,
                    },
                },
            },
            scales: {
                x: { ticks: { color: "#888", font: { size: 11 } }, grid: { color: "rgba(128,128,128,0.12)" } },
                y: { ticks: { color: "#888" }, grid: { color: "rgba(128,128,128,0.12)" }, beginAtZero: true },
            },
        },
    });

    renderStatsSummary(history);
}

function renderStatsSummary(history) {
    const summary = document.getElementById("stats-summary");
    if (!summary) return;
    const values = Object.values(history).map((v) => Number(v) || 0);
    const total = values.reduce((a, b) => a + b, 0);
    const best = values.length ? Math.max(...values) : 0;
    const daysActive = values.filter((v) => v > 0).length;

    summary.innerHTML = `
        <div class="stat-box"><div class="stat-box-val">${total}</div><div class="stat-box-lbl">TOTAL XP</div></div>
        <div class="stat-box"><div class="stat-box-val">${best}</div><div class="stat-box-lbl">BEST DAY</div></div>
        <div class="stat-box"><div class="stat-box-val">${daysActive}</div><div class="stat-box-lbl">DAYS ACTIVE</div></div>
        <div class="stat-box"><div class="stat-box-val">${level}</div><div class="stat-box-lbl">CURRENT LVL</div></div>
    `;
}

// ── PROFILE ───────────────────────────────────────────

function renderProfile() {
    const container = document.getElementById("profile-container");
    if (!container) return;

    const history = safeParseJSON("xpHistory", {});
    const values = Object.values(history).map((v) => Number(v) || 0);
    const totalXP = values.reduce((a, b) => a + b, 0);
    const daysActive = values.filter((v) => v > 0).length;
    const bossesDefeated = defeatedBosses.length;
    const achievementsUnlocked = unlockedAchievements.length;
    const heroTitle = getHeroTitle(level);

    const recentBadges = unlockedAchievements.slice(-3).map((id) => {
        const a = ACHIEVEMENTS.find((item) => item.id === id);
        return a ? `<div class="profile-badge">${a.icon} ${a.name}</div>` : "";
    }).join("");

    container.innerHTML = `
        <div class="profile-hero-card">
            <div class="profile-avatar">⚔️</div>
            <div class="profile-name">SOUMIK</div>
            <div class="profile-title">${heroTitle}</div>
            <div class="profile-level-badge">LEVEL ${level}</div>
            <div class="profile-xp-bar-wrap">
                <div class="profile-xp-bar-inner" style="width:${Math.min(Math.max(xp, 0), 100)}%"></div>
            </div>
            <div class="profile-xp-label">${xp} / 100 XP to next level</div>
        </div>
        <div class="profile-stats-grid">
            <div class="profile-stat"><div class="profile-stat-val">${totalXP}</div><div class="profile-stat-lbl">TOTAL XP</div></div>
            <div class="profile-stat"><div class="profile-stat-val">${daysActive}</div><div class="profile-stat-lbl">DAYS ACTIVE</div></div>
            <div class="profile-stat"><div class="profile-stat-val">${bossesDefeated}</div><div class="profile-stat-lbl">BOSSES SLAIN</div></div>
            <div class="profile-stat"><div class="profile-stat-val">${achievementsUnlocked}</div><div class="profile-stat-lbl">ACHIEVEMENTS</div></div>
        </div>
        <div class="profile-recent">
            <div class="profile-recent-title">— RECENT ACHIEVEMENTS —</div>
            <div class="profile-badge-row">
                ${recentBadges || '<div class="profile-empty">No achievements yet. Get grinding! 💪</div>'}
            </div>
        </div>
    `;
}

// ── XP SHOP ───────────────────────────────────────────

const SHOP_ITEMS = [
    { id: "gaming",     icon: "🎮", name: "1 Hour Gaming", cost: 50 },
    { id: "cheatmeal",  icon: "🍕", name: "Cheat Meal",    cost: 75 },
    { id: "netflix",    icon: "📺", name: "Netflix Binge", cost: 60 },
    { id: "sleep",      icon: "😴", name: "Sleep In Late", cost: 40 },
    { id: "buy",        icon: "🛍️", name: "Buy Something", cost: 200 },
    { id: "phonebreak", icon: "📵", name: "Phone Break",   cost: 30 },
];

function saveShopState() {
    localStorage.setItem("spendableXP", String(spendableXP));
    localStorage.setItem("purchaseHistory", JSON.stringify(purchaseHistory));
}

function buyItem(itemId) {
    const item = SHOP_ITEMS.find((i) => i.id === itemId);
    if (!item) return;
    if (spendableXP < item.cost) {
        showToast(`❌ Not enough XP! Need ${item.cost} XP`);
        return;
    }
    if (!window.confirm(`Spend ${item.cost} XP on ${item.name}?`)) return;

    spendableXP -= item.cost;
    purchaseHistory.push({ id: itemId, name: item.name, cost: item.cost, date: new Date().toLocaleDateString() });
    saveShopState();
    showToast(`✅ Enjoyed: ${item.name} 🎉`);
    renderShop();
}

function renderShop() {
    const grid = document.getElementById("shop-grid");
    if (!grid) return;
    const shopCount = document.getElementById("shop-xp-count");
    if (shopCount) shopCount.textContent = spendableXP;

    grid.innerHTML = "";
    SHOP_ITEMS.forEach((item) => {
        const canAfford = spendableXP >= item.cost;
        const timesBought = purchaseHistory.filter((p) => p.id === item.id).length;
        const card = document.createElement("div");
        card.className = `shop-card${!canAfford ? " cant-afford" : ""}`;

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "shop-btn";
        btn.disabled = !canAfford;
        btn.textContent = canAfford ? "BUY" : `NEED ${item.cost} XP`;
        btn.addEventListener("click", () => buyItem(item.id));

        card.innerHTML = `
            <div class="shop-icon">${item.icon}</div>
            <div class="shop-name">${item.name}</div>
            <div class="shop-cost">💰 ${item.cost} XP</div>
            ${timesBought > 0 ? `<div class="shop-purchased">BOUGHT ${timesBought}x</div>` : ""}
        `;
        card.appendChild(btn);
        grid.appendChild(card);
    });
}

// ── SIDEBAR & NAVIGATION ──────────────────────────────

const sidebar = document.getElementById("sidebar");
const overlay = document.getElementById("overlay");
const menuBtn = document.getElementById("menuBtn");
const closeBtn = document.getElementById("closeSidebar");

function openSidebar() {
    if (sidebar) sidebar.classList.add("open");
    if (overlay) overlay.classList.add("open");
}

function closeSidebar() {
    if (sidebar) sidebar.classList.remove("open");
    if (overlay) overlay.classList.remove("open");
}

if (menuBtn) menuBtn.addEventListener("click", openSidebar);
if (closeBtn) closeBtn.addEventListener("click", closeSidebar);
if (overlay) overlay.addEventListener("click", closeSidebar);

function showLevelUp(newLevel) {
    const popup = document.getElementById("levelUpPopup");
    const text = document.getElementById("levelUpText");
    if (!popup || !text) return;
    text.textContent = `You reached Level ${newLevel}`;
    popup.classList.remove("show");
    requestAnimationFrame(() => {
        popup.classList.add("show");
    });
    setTimeout(() => popup.classList.remove("show"), 2800);
}

function navigateTo(pageId) {
    document.querySelectorAll(".page").forEach((page) => {
        page.style.display = "none";
    });

    const target = document.getElementById(`page-${pageId}`);
    if (target) target.style.display = "block";

    if (pageId === "boss") renderBossPage();
    if (pageId === "stats") renderChart();
    if (pageId === "profile") renderProfile();
    if (pageId === "shop") renderShop();

    document.querySelectorAll(".nav-link").forEach((link) => {
        link.classList.toggle("active", link.dataset.page === pageId);
    });

    closeSidebar();
}

document.querySelectorAll(".nav-link").forEach((link) => {
    link.addEventListener("click", () => {
        const page = link.dataset.page;
        if (page === "logout") {
            if (window.confirm("Log out and reset progress?")) {
                localStorage.clear();
                location.reload();
            }
            return;
        }
        navigateTo(page);
    });
});

// ── THEME ─────────────────────────────────────────────

function applyTheme(theme) {
    if (theme === "light") {
        document.documentElement.setAttribute("data-theme", "light");
    } else {
        document.documentElement.removeAttribute("data-theme");
    }
}

function toggleTheme() {
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    const nextTheme = isLight ? "dark" : "light";
    applyTheme(nextTheme);
    localStorage.setItem("theme", nextTheme);
}

const themeBtn = document.getElementById("themeToggleBtn");
if (themeBtn) themeBtn.addEventListener("click", toggleTheme);

const savedTheme = localStorage.getItem("theme");
if (savedTheme === "light") {
    applyTheme("light");
}

// ── INIT ──────────────────────────────────────────────

updateUI();
navigateTo("dashboard");
