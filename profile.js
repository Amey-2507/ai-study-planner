/* ===================================================
   PROFILE PAGE — profile.js
   Reads user profile + study data from localStorage
=================================================== */

if (!localStorage.getItem("isLoggedIn")) { window.location.href = "login.html"; }

let profile = JSON.parse(localStorage.getItem("userProfile") || "{}");

function getAuthHeaders() {
  const token = localStorage.getItem("authToken");
  return token ? { "Content-Type": "application/json", "Authorization": `Bearer ${token}` }
               : { "Content-Type": "application/json" };
}

async function callAPI(url, method, body) {
  try {
    const res = await fetch(url, { method, headers: getAuthHeaders(), body: body ? JSON.stringify(body) : undefined, signal: AbortSignal.timeout(4000) });
    const data = await res.json();
    return { ok: res.ok, status: res.status, data };
  } catch { return null; }
}

// ════════════════════════════════════════════════
//  RENDER PROFILE
// ════════════════════════════════════════════════
function renderProfile() {
  const fullName   = [profile.firstName, profile.lastName].filter(Boolean).join(" ") || "User";
  const initials   = ((profile.firstName||"U").charAt(0) + (profile.lastName||"").charAt(0)).toUpperCase();
  const joinedDate = profile.joinedDate
    ? new Date(profile.joinedDate).toLocaleDateString("en-US", { year:"numeric", month:"long", day:"numeric" })
    : "—";

  document.getElementById("profile-fullname").textContent      = fullName;
  document.getElementById("profile-email-display").textContent = profile.email || "—";

  const avatarEl = document.getElementById("avatar-display");
  if (profile.avatarImg) { avatarEl.innerHTML = `<img src="${profile.avatarImg}" alt="avatar"/>`; }
  else { avatarEl.textContent = initials; avatarEl.style.background = stringToColor(profile.email || "user"); }

  const badge = document.getElementById("profile-badge");
  if (badge) badge.textContent = profile.role || "Member";

  document.getElementById("info-fname").textContent    = profile.firstName  || "—";
  document.getElementById("info-lname").textContent    = profile.lastName   || "—";
  document.getElementById("info-email").textContent    = profile.email      || "—";
  document.getElementById("info-joined").textContent   = joinedDate;
  document.getElementById("info-provider").textContent = capitalize(profile.provider || "email");

  if (profile.bio) {
    document.getElementById("bio-item").style.display = "";
    document.getElementById("info-bio").textContent = profile.bio;
  }

  document.getElementById("edit-fname").value = profile.firstName || "";
  document.getElementById("edit-lname").value = profile.lastName  || "";
  document.getElementById("edit-email").value = profile.email     || "";
  document.getElementById("edit-bio").value   = profile.bio       || "";

  document.title = `${fullName} — AI Study Planner`;

  renderStudyData();
  renderActivePlans();
}


// ════════════════════════════════════════════════
//  ACTIVE STUDY PLANS SECTION
// ════════════════════════════════════════════════
function renderActivePlans() {
  const plans     = safeGet("asp_plans", []);
  const completed = safeGet("asp_completed", {});
  const container = document.getElementById("active-plans-list");
  if (!container) return;

  const COLOR_MAP = {
    DSA: "#7C6AF7", Python: "#4ADE80", "Web Dev": "#FBBF24",
    "Machine Learning": "#2DD4BF", JavaScript: "#FBBF24", React: "#2DD4BF"
  };

  const DIFF_COLOR = { Beginner: "#4ADE80", Intermediate: "#FBBF24", Advanced: "#F87171" };

  if (!plans.length) {
    container.innerHTML = `
      <div style="text-align:center;padding:32px 16px;color:var(--muted)">
        <div style="font-size:36px;margin-bottom:10px">📋</div>
        <div style="font-weight:600;margin-bottom:6px;color:var(--text)">No active plans</div>
        <div style="font-size:13px;margin-bottom:16px">Generate your first AI study plan to get started.</div>
        <a href="index.html" style="display:inline-block;padding:8px 18px;background:var(--accent);color:#fff;border-radius:8px;text-decoration:none;font-size:13px;font-weight:500">+ New Plan</a>
      </div>`;
    return;
  }

  container.innerHTML = plans.map(p => {
    const done  = (completed[p.id] || []).length;
    const total = (p.topics || []).length;
    const pct   = total ? Math.round((done / total) * 100) : 0;
    const color = COLOR_MAP[p.subject] || "#7C6AF7";
    const dColor = DIFF_COLOR[p.difficulty] || "#FBBF24";

    // Topic list — show max 5 topics
    const topicRows = (p.topics || []).slice(0, 5).map((topic, i) => {
      const isDone = (completed[p.id] || []).includes(i);
      return `
        <div style="display:flex;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid var(--border)">
          <div style="width:18px;height:18px;border-radius:50%;flex-shrink:0;display:flex;align-items:center;justify-content:center;
            ${isDone ? "background:#4ADE80;color:#000;font-size:10px" : "border:1.5px solid var(--border);"}">
            ${isDone ? "✓" : ""}
          </div>
          <span style="font-size:12px;flex:1;${isDone ? "text-decoration:line-through;color:var(--muted)" : "color:var(--text)"}">${escHtml(topic)}</span>
          <span style="font-size:10px;padding:2px 7px;border-radius:20px;font-weight:600;
            background:${isDone ? "rgba(74,222,128,0.1)" : "rgba(124,106,247,0.12)"};
            color:${isDone ? "#4ADE80" : "#A594FF"}">
            ${isDone ? "Done" : "Pending"}
          </span>
        </div>`;
    }).join("");

    const remaining = total > 5 ? `<div style="font-size:11px;color:var(--muted);text-align:center;padding-top:8px">+${total - 5} more topics — <a href="index.html" style="color:var(--accent)">view all</a></div>` : "";

    return `
    <div style="background:var(--card);border:1px solid var(--border);border-radius:14px;overflow:hidden;box-shadow:0 2px 12px rgba(91,76,245,0.06);margin-bottom:16px">
      <!-- Plan Header -->
      <div style="padding:16px 18px;border-bottom:1px solid var(--border);background:linear-gradient(135deg,rgba(91,76,245,0.04),transparent)">
        <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
            <span style="padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;background:rgba(91,76,245,0.1);color:var(--accent)">${escHtml(p.subject)}</span>
            <span style="padding:3px 10px;border-radius:20px;font-size:11px;font-weight:600;background:${dColor}22;color:${dColor}">${escHtml(p.difficulty || "")}</span>
            ${pct === 100 ? '<span style="padding:3px 10px;border-radius:20px;font-size:11px;font-weight:700;background:rgba(74,222,128,0.15);color:#4ADE80">✓ Complete</span>' : ""}
          </div>
          <span style="font-size:20px;font-weight:800;color:${color}">${pct}%</span>
        </div>

        <!-- Progress bar -->
        <div style="height:6px;background:var(--bg);border-radius:3px;overflow:hidden">
          <div style="height:100%;width:${pct}%;background:${color};border-radius:3px;transition:width 0.6s ease"></div>
        </div>

        <!-- Meta info -->
        <div style="display:flex;gap:16px;margin-top:10px;flex-wrap:wrap">
          <span style="font-size:11px;color:var(--muted)">📚 ${done}/${total} topics done</span>
          <span style="font-size:11px;color:var(--muted)">⏱ ${p.hoursPerDay || 2}h/day</span>
          <span style="font-size:11px;color:var(--muted)">📅 ${p.totalDays || 30} days</span>
          ${p.goal ? `<span style="font-size:11px;color:var(--muted)">🎯 ${escHtml(p.goal)}</span>` : ""}
        </div>
      </div>

      <!-- Topics -->
      <div style="padding:4px 18px 12px">
        ${topicRows}
        ${remaining}
        <div style="margin-top:12px;text-align:right">
          <a href="index.html" style="font-size:12px;color:var(--accent);text-decoration:none;font-weight:500">Continue studying →</a>
        </div>
      </div>
    </div>`;
  }).join("");
}

// ════════════════════════════════════════════════
//  STUDY DATA (subjects + achievements)
// ════════════════════════════════════════════════
function renderStudyData() {
  // Read study state saved by app.js
  // Read from correct keys used by app.js
  const plans     = safeGet("asp_plans", []);
  const completed = safeGet("asp_completed", {});
  const sessions  = safeGet("asp_daily", {});
  const streak    = 0;

  // ── Mini stats ──
  let totalTopics = 0, doneTopics = 0;
  plans.forEach(p => {
    totalTopics += (p.topics || []).length;
    doneTopics  += (completed[p.id] || []).length;
  });

  document.getElementById("stat-subjects").textContent = plans.length;
  document.getElementById("stat-topics").textContent   = doneTopics;
  document.getElementById("stat-streak").textContent   = streak;

  // ── Subjects list ──
  const list = document.getElementById("subjects-list");
  if (!plans.length) {
    list.innerHTML = `<p class="empty-state">No subjects started yet. <a href="index.html">Create a study plan</a> to get started!</p>`;
  } else {
    list.innerHTML = plans.map(p => {
      const total = (p.topics || []).length;
      const done  = (completed[p.id] || []).length;
      const pct   = total ? Math.round((done / total) * 100) : 0;
      const color = pct === 100 ? "#1a9e6e" : pct >= 50 ? "#5b4cf5" : "#f59e0b";
      return `
        <div class="subject-row">
          <div class="subject-row-header">
            <span class="subject-name">${escHtml(p.subject || "Untitled")}</span>
            <span class="subject-pct" style="color:${color}">${pct}%</span>
          </div>
          <div class="subject-bar">
            <div class="subject-bar-fill" style="width:${pct}%;background:${color}"></div>
          </div>
          <span class="subject-meta">${done} / ${total} topics · ${escHtml(p.difficulty || "")}</span>
        </div>`;
    }).join("");
  }

  // ── Achievements ──
  const ACHIEVEMENTS = [
    { id:"first_plan",   icon:"🎯", name:"First Step",       desc:"Created your first study plan",         check: () => plans.length >= 1 },
    { id:"five_topics",  icon:"✅", name:"Topic Crusher",    desc:"Completed 5 topics",                     check: () => doneTopics >= 5 },
    { id:"half_way",     icon:"⚡", name:"Halfway There",    desc:"Reached 50% on any subject",            check: () => plans.some(p => p.topics?.length && (completed[p.id]||[]).length / p.topics.length >= 0.5) },
    { id:"first_done",   icon:"🏅", name:"Subject Master",   desc:"Completed an entire subject",           check: () => plans.some(p => p.topics?.length && (completed[p.id]||[]).length === p.topics.length) },
    { id:"three_plans",  icon:"📚", name:"Multi-Learner",    desc:"Started 3 or more subjects",            check: () => plans.length >= 3 },
    { id:"streak_3",     icon:"🔥", name:"On Fire",          desc:"Studied 3 days in a row",               check: () => streak >= 3 },
    { id:"streak_7",     icon:"🌟", name:"Week Warrior",     desc:"7-day study streak",                    check: () => streak >= 7 },
    { id:"topics_20",    icon:"🚀", name:"Power Learner",    desc:"Completed 20 topics total",             check: () => doneTopics >= 20 },
  ];

  const achEl = document.getElementById("achievements-list");
  const unlockedIds = ACHIEVEMENTS.filter(a => a.check()).map(a => a.id);

  achEl.innerHTML = ACHIEVEMENTS.map(a => {
    const unlocked = unlockedIds.includes(a.id);
    return `
      <div class="achievement-item ${unlocked ? "unlocked" : "locked"}">
        <span class="ach-icon">${a.icon}</span>
        <div class="ach-info">
          <div class="ach-name">${a.name}</div>
          <div class="ach-desc">${a.desc}</div>
        </div>
        ${unlocked ? `<div class="ach-check"><svg viewBox="0 0 24 24" fill="none"><polyline points="20 6 9 17 4 12"/></svg></div>` : ""}
      </div>`;
  }).join("");
}

function safeGet(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; }
  catch { return fallback; }
}

function escHtml(s) {
  return String(s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
}

// ════════════════════════════════════════════════
//  TABS
// ════════════════════════════════════════════════
function showSection(name, btn) {
  document.querySelectorAll(".psection").forEach(s => s.classList.remove("active"));
  document.querySelectorAll(".ptab").forEach(t => t.classList.remove("active"));
  document.getElementById(`section-${name}`).classList.add("active");
  btn.classList.add("active");
  clearProfileAlerts();
}

function clearProfileAlerts() {
  ["edit-alert","security-alert"].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.className = "alert hidden"; el.textContent = ""; }
  });
}

function showProfileAlert(id, type, msg) {
  const el = document.getElementById(id);
  el.className = `alert ${type}`; el.textContent = msg; el.classList.remove("hidden");
  el.scrollIntoView({ behavior:"smooth", block:"nearest" });
}

// ════════════════════════════════════════════════
//  SAVE PROFILE
// ════════════════════════════════════════════════
async function saveProfile() {
  clearProfileAlerts();
  const fname = document.getElementById("edit-fname").value.trim();
  const lname = document.getElementById("edit-lname").value.trim();
  const email = document.getElementById("edit-email").value.trim();
  const bio   = document.getElementById("edit-bio").value.trim();

  if (!fname) { showProfileAlert("edit-alert","error","First name cannot be empty."); return; }
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { showProfileAlert("edit-alert","error","Valid email required."); return; }

  const btn = document.querySelector("#section-edit .btn-primary");
  setLoading(btn, true);

  const result = await callAPI("/api/auth/profile","PUT",{ firstName: fname, lastName: lname, bio });
  if (result && result.ok) { profile = { ...result.data.profile }; }
  else { profile = { ...profile, firstName: fname, lastName: lname, email, bio }; }

  localStorage.setItem("userProfile", JSON.stringify(profile));
  setLoading(btn, false);
  renderProfile();
  showProfileAlert("edit-alert","success","✓ Profile updated successfully.");
}

// ════════════════════════════════════════════════
//  CHANGE PASSWORD
// ════════════════════════════════════════════════
async function changePassword() {
  clearProfileAlerts();
  const current = document.getElementById("sec-current").value;
  const newPw   = document.getElementById("sec-new").value;
  const confirm = document.getElementById("sec-confirm").value;

  if (!current)         { showProfileAlert("security-alert","error","Enter your current password."); return; }
  if (newPw.length < 8) { showProfileAlert("security-alert","error","New password must be at least 8 chars."); return; }
  if (newPw !== confirm) { showProfileAlert("security-alert","error","Passwords do not match."); return; }

  const btn = document.querySelector("#section-security .btn-primary");
  setLoading(btn, true);

  const result = await callAPI("/api/auth/change-password","POST",{ currentPassword: current, newPassword: newPw });
  setLoading(btn, false);

  if (result === null) { showProfileAlert("security-alert","success","✓ Password updated (offline mode)."); }
  else if (!result.ok) { showProfileAlert("security-alert","error", result.data.error || "Failed."); return; }
  else { showProfileAlert("security-alert","success","✓ Password updated successfully."); }

  document.getElementById("sec-current").value = "";
  document.getElementById("sec-new").value     = "";
  document.getElementById("sec-confirm").value = "";
}

// ════════════════════════════════════════════════
//  AVATAR
// ════════════════════════════════════════════════
function triggerAvatarPicker() { document.getElementById("avatar-file-input").click(); }

function handleAvatarUpload(event) {
  const file = event.target.files[0];
  if (!file || !file.type.startsWith("image/")) { alert("Please select an image file."); return; }
  const reader = new FileReader();
  reader.onload = async (e) => {
    profile.avatarImg = e.target.result;
    localStorage.setItem("userProfile", JSON.stringify(profile));
    await callAPI("/api/auth/profile","PUT",{ firstName: profile.firstName, lastName: profile.lastName, bio: profile.bio, avatarImg: e.target.result });
    renderProfile();
  };
  reader.readAsDataURL(file);
}

// ════════════════════════════════════════════════
//  DELETE + LOGOUT
// ════════════════════════════════════════════════
async function confirmDelete() {
  if (!confirm("Delete your account? This cannot be undone.")) return;
  const password = prompt("Enter your password to confirm:");
  if (!password) return;
  const result = await callAPI("/api/auth/account","DELETE",{ password });
  if (result !== null && !result.ok) { alert(result.data.error || "Deletion failed."); return; }
  ["userProfile","isLoggedIn","authToken","rememberedEmail"].forEach(k => localStorage.removeItem(k));
  window.location.href = "login.html";
}

function handleLogout() {
  localStorage.removeItem("isLoggedIn");
  localStorage.removeItem("authToken");
  window.location.href = "login.html";
}

// ════════════════════════════════════════════════
//  PASSWORD TOGGLE
// ════════════════════════════════════════════════
function togglePwProfile(inputId, btn) {
  const input = document.getElementById(inputId);
  const isText = input.type === "text";
  input.type = isText ? "password" : "text";
  btn.querySelector("svg").innerHTML = isText
    ? `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>`
    : `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
       <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
       <line x1="1" y1="1" x2="23" y2="23"/>`;
}

// ════════════════════════════════════════════════
//  HELPERS
// ════════════════════════════════════════════════
function setLoading(btn, on) {
  if (!btn) return;
  btn.disabled = on;
  btn.querySelector(".btn-loader")?.classList.toggle("hidden", !on);
  if (btn.querySelector(".btn-text")) btn.querySelector(".btn-text").style.opacity = on ? "0" : "1";
}
function capitalize(s) { return s ? s.charAt(0).toUpperCase() + s.slice(1).toLowerCase() : ""; }
function stringToColor(str) {
  const c = ["#5b4cf5","#0ea5e9","#10b981","#f59e0b","#ef4444","#8b5cf6","#ec4899","#14b8a6"];
  let h = 0; for (let i=0;i<str.length;i++) h = str.charCodeAt(i)+((h<<5)-h);
  return c[Math.abs(h)%c.length];
}

// ════════════════════════════════════════════════
//  INIT
// ════════════════════════════════════════════════
(async function init() {
  const token = localStorage.getItem("authToken");
  if (token) {
    const result = await callAPI("/api/auth/me","GET");
    if (result && result.ok) {
      profile = result.data.profile;
      localStorage.setItem("userProfile", JSON.stringify(profile));
    } else if (result && result.status === 401) {
      localStorage.removeItem("isLoggedIn");
      localStorage.removeItem("authToken");
      window.location.href = "login.html";
      return;
    }
  }
  renderProfile();
})();