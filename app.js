/* =============================================================
   AI STUDY PLANNER — app.js
   Frontend Logic: Routing, Rendering, API Calls, State
============================================================= */

"use strict";

// ================================================================
//  CONSTANTS & SUBJECT DATA
// ================================================================

const API_BASE = window.location.protocol === "file:" ? "http://localhost:3000" : "";
const apiUrl = path => `${API_BASE}${path}`;

const SUBJECTS = {
  DSA: {
    color: "purple", icon: "🧮",
    desc: "Arrays, Trees, Graphs, Dynamic Programming",
    topics: [
      "Arrays & Strings", "Linked Lists", "Stacks & Queues",
      "Binary Trees", "Graphs & BFS/DFS", "Dynamic Programming",
      "Sorting Algorithms", "Hash Tables", "Heaps & Priority Queues",
      "Tries & Advanced Trees"
    ]
  },
  Python: {
    color: "green", icon: "🐍",
    desc: "Core Python & popular libraries",
    topics: [
      "Variables & Data Types", "Functions & Scope", "OOP & Classes",
      "File I/O & Exceptions", "List Comprehensions", "Generators & Iterators",
      "Decorators", "NumPy Basics", "Pandas Basics", "Testing with Pytest"
    ]
  },
  "Web Dev": {
    color: "amber", icon: "🌐",
    desc: "HTML, CSS, JavaScript & Backend",
    topics: [
      "HTML Semantics", "CSS Flexbox & Grid", "Responsive Design",
      "JavaScript Basics", "DOM Manipulation", "Fetch API & REST",
      "Node.js Basics", "Express.js", "SQL & Databases", "Deployment"
    ]
  },
  "Machine Learning": {
    color: "teal", icon: "🤖",
    desc: "ML algorithms & deep learning fundamentals",
    topics: [
      "Linear Regression", "Logistic Regression", "Decision Trees",
      "Random Forest", "SVM", "K-Means Clustering", "Neural Networks",
      "CNN Architectures", "RNN & LSTM", "Model Evaluation & Tuning"
    ]
  },
  JavaScript: {
    color: "amber", icon: "⚡",
    desc: "Modern JS, ES6+ & async programming",
    topics: [
      "Variables & Scope", "Functions & Closures", "Promises & Async/Await",
      "ES6 Modules", "Array Methods", "Object Patterns", "Prototype Chain",
      "Event Loop", "Error Handling", "DOM APIs & Events"
    ]
  },
  React: {
    color: "teal", icon: "⚛️",
    desc: "Component architecture, hooks & state management",
    topics: [
      "JSX Basics", "Components & Props", "State with useState",
      "useEffect Hook", "Context API", "useReducer Hook",
      "Custom Hooks", "React Router", "Redux / Zustand", "Testing React Apps"
    ]
  }
};

const COLOR_HEX = {
  purple: "#7C6AF7", green: "#4ADE80",
  amber: "#FBBF24", teal: "#2DD4BF", red: "#F87171"
};

const DIFF_COLOR = {
  Beginner: "green", Intermediate: "amber", Advanced: "red"
};

const DEMO_WEEK_MINUTES = [75, 120, 90, 150, 105, 180, 60];

// ================================================================
//  STATE  (persisted via localStorage)
// ================================================================

const State = {
  page: "dashboard",
  plans: load("asp_plans", []),
  completed: load("asp_completed", {}),
  sessions: load("asp_sessions", {}),
  sessionLog: load("asp_session_log", []),
  chatHistory: [],

  save() {
    save("asp_plans", this.plans);
    save("asp_completed", this.completed);
    save("asp_sessions", this.sessions);
    save("asp_session_log", this.sessionLog);
  }
};

function getCurrentUser() {
  return load("userProfile", {});
}

function isAdminUser() {
  const profile = getCurrentUser();
  return (profile.email || "").toLowerCase() === "admin01" || profile.role === "Administrator";
}

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; }
  catch { return fallback; }
}

function save(key, val) {
  localStorage.setItem(key, JSON.stringify(val));
}

function sessionMinutes(seconds) {
  return Math.max(1, Math.ceil(seconds / 60));
}

function logStudySession(subject, seconds, source = "timer") {
  if (!subject || seconds <= 0) return 0;
  const mins = sessionMinutes(seconds);
  State.sessions[subject] = (State.sessions[subject] || 0) + mins;
  State.sessionLog.push({
    id: Date.now().toString(),
    subject,
    seconds,
    minutes: mins,
    source,
    createdAt: new Date().toISOString()
  });
  State.save();
  return mins;
}

function getWeekStudyMinutes() {
  const week = Array(7).fill(0);
  const now = new Date();
  const todayIndex = (now.getDay() + 6) % 7;
  const monday = new Date(now);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(now.getDate() - todayIndex);

  State.sessionLog.forEach(item => {
    const d = new Date(item.createdAt);
    if (Number.isNaN(d.getTime()) || d < monday) return;
    const idx = (d.getDay() + 6) % 7;
    week[idx] += Number(item.minutes) || sessionMinutes(Number(item.seconds) || 0);
  });

  if (!State.sessionLog.length && !Object.keys(State.sessions).length) {
    return [...DEMO_WEEK_MINUTES];
  }

  if (!State.sessionLog.length) {
    const savedTotal = Object.values(State.sessions).reduce((a, b) => a + Number(b || 0), 0);
    if (savedTotal > 0) week[todayIndex] = savedTotal;
  }

  return week;
}

// ================================================================
//  ROUTER
// ================================================================

const PAGE_META = {
  dashboard: ["Dashboard",    "Welcome back! Here's your study overview."],
  subjects:  ["Subjects",     "Browse and manage your learning paths."],
  planner:   ["Study Plan",   "Your active topics and personalised schedule."],
  analytics: ["Analytics",    "Visualise your progress over time."],
  admin:     ["Admin",        "Monitor users, AI status, and app activity."],
  timer:     ["Study Timer",  "Focus mode — log your study sessions."],
  ai:        ["AI Coach",     "Get personalised guidance powered by Groq AI."]
};

function navigateTo(page) {
  if (page === "admin" && !isAdminUser()) page = "dashboard";
  State.page = page;
  document.body.classList.toggle("admin-mode", page === "admin");

  // Update nav highlight
  document.querySelectorAll(".nav-item").forEach(el => {
    el.classList.toggle("active", el.dataset.page === page);
  });

  // Update topbar
  const [title, sub] = PAGE_META[page] || ["Page", ""];
  document.getElementById("page-title").textContent = title;
  document.getElementById("page-sub").textContent   = sub;

  // Render page
  const renderers = {
    dashboard: renderDashboard,
    subjects:  renderSubjects,
    planner:   renderPlanner,
    analytics: renderAnalytics,
    admin:     renderAdmin,
    timer:     renderTimer,
    ai:        renderAI
  };

  const el = document.getElementById("content");
  el.innerHTML = (renderers[page] || (() => ""))();
  el.classList.remove("fade-up");
  void el.offsetWidth; // reflow
  el.classList.add("fade-up");

  // Post-render hooks
  if (page === "analytics") setTimeout(animateBars, 100);
  if (page === "admin") setTimeout(loadAdminSummary, 50);
}

// Bind nav buttons
document.querySelectorAll(".nav-item").forEach(btn => {
  btn.addEventListener("click", () => navigateTo(btn.dataset.page));
});

// ================================================================
//  DASHBOARD
// ================================================================

function renderDashboard() {
  const totalTopics = State.plans.reduce((a, p) => a + p.topics.length, 0);
  const doneCt      = Object.values(State.completed).flat().length;
  const pct         = totalTopics ? Math.round(doneCt / totalTopics * 100) : 0;
  const totalMin    = Object.values(State.sessions).reduce((a, b) => a + b, 0);
  const hrs         = Math.floor(totalMin / 60);

  return /* html */`
  <div class="grid-4 mb-3">
    ${statCard("c-purple", "ti-books",       State.plans.length,  "Active Plans")}
    ${statCard("c-green",  "ti-checks",      doneCt,              "Topics Done")}
    ${statCard("c-amber",  "ti-clock",       hrs + "h",           "Hours Studied")}
    ${statCard("c-teal",   "ti-chart-line",  pct + "%",           "Overall Progress")}
  </div>

  <div class="row">
    <div class="col" style="flex:1.5">
      <div class="card">
        <div class="section-header">
          <span class="section-title">Active Study Plans</span>
          <button class="btn btn-sm btn-primary" onclick="openModal()">
            <i class="ti ti-plus"></i> Add Plan
          </button>
        </div>
        ${renderPlanList()}
      </div>
    </div>

    <div class="col">
      <div class="card" style="height:100%">
        <div class="section-header">
          <span class="section-title">Today's Focus</span>
        </div>
        ${renderTodayFocus()}
      </div>
    </div>
  </div>`;
}

function statCard(color, icon, value, label) {
  return /* html */`
  <div class="stat-card ${color}">
    <div class="stat-icon ${color}"><i class="ti ${icon}"></i></div>
    <div class="stat-value">${value}</div>
    <div class="stat-label">${label}</div>
  </div>`;
}

function renderPlanList() {
  if (!State.plans.length) return /* html */`
    <div class="empty-state">
      <div class="empty-icon">📚</div>
      <div class="empty-title">No plans yet</div>
      <div class="empty-desc">Generate your first AI-powered study plan!</div>
      <button class="btn btn-primary" onclick="openModal()">
        <i class="ti ti-sparkles"></i> Generate Plan
      </button>
    </div>`;

  return State.plans.map(p => {
    const meta  = SUBJECTS[p.subject] || { color: "purple" };
    const done  = (State.completed[p.id] || []).length;
    const ppct  = Math.round(done / p.topics.length * 100);
    const hex   = COLOR_HEX[meta.color] || "#7C6AF7";
    const dClr  = DIFF_COLOR[p.difficulty] || "amber";

    return /* html */`
    <div style="padding:13px 0;border-bottom:1px solid var(--border)">
      <div class="flex items-center justify-between mb-1">
        <div class="flex gap-1 items-center">
          <span class="badge badge-${meta.color}">${p.subject}</span>
          <span class="badge badge-${dClr}">${p.difficulty}</span>
        </div>
        <span class="text-sm text-muted">${done}/${p.topics.length} topics</span>
      </div>
      <div class="progress-bar mt-1">
        <div class="progress-fill" style="width:${ppct}%;background:${hex}"></div>
      </div>
      <div class="flex justify-between mt-1">
        <span class="text-xs text-muted">${ppct}% complete</span>
        <button class="btn btn-xs" onclick="navigateTo('planner')">Continue →</button>
      </div>
    </div>`;
  }).join("");
}

function renderTodayFocus() {
  if (!State.plans.length)
    return `<p class="text-sm text-muted text-center" style="padding:20px">Add a plan to see today's topics.</p>`;

  const p    = State.plans[0];
  const done = State.completed[p.id] || [];
  const items = p.topics
    .map((t, i) => ({ t, i }))
    .filter(({ i }) => !done.includes(i))
    .slice(0, 5);

  if (!items.length)
    return `<p class="text-sm text-muted">All topics complete! 🎉</p>`;

  return items.map(({ t, i }) => /* html */`
    <div class="topic-item">
      <div class="topic-check" onclick="toggleTopic('${p.id}',${i})"></div>
      <span class="topic-name">${t}</span>
      <span class="topic-time">${p.hoursPerDay}h</span>
    </div>`).join("");
}

// ================================================================
//  SUBJECTS PAGE
// ================================================================

function renderSubjects() {
  const cards = Object.entries(SUBJECTS).map(([name, meta]) => /* html */`
    <div class="subject-card" onclick="selectSubject('${name}')">
      <div class="subject-card-icon">${meta.icon}</div>
      <div class="flex items-center gap-1 mb-2">
        <span class="badge badge-${meta.color}">${name}</span>
      </div>
      <div class="subject-card-name">${name}</div>
      <div class="subject-card-desc">${meta.desc}</div>
      <div class="subject-card-meta">${meta.topics.length} topics included</div>
    </div>`).join("");

  const custom = /* html */`
    <div class="subject-card subject-card-custom" onclick="openCustomModal()">
      <div style="font-size:28px;color:var(--text-dim);margin-bottom:8px">+</div>
      <div class="subject-card-name">Custom Subject</div>
      <div class="subject-card-desc">Define your own learning path with custom topics and goals.</div>
    </div>`;

  return /* html */`
  <div class="ai-box mb-3">
    <p>Choose from 6 built-in learning paths or create a custom subject.
    Each plan adapts to your difficulty level and daily time availability.</p>
  </div>
  <div class="grid-3">${cards}${custom}</div>`;
}

// ================================================================
//  PLANNER PAGE
// ================================================================

function renderPlanner() {
  if (!State.plans.length) return /* html */`
    <div class="card">
      <div class="empty-state">
        <div class="empty-icon">📋</div>
        <div class="empty-title">No study plans yet</div>
        <div class="empty-desc">Generate your first AI-powered study plan to get started.</div>
        <button class="btn btn-primary" onclick="openModal()">
          <i class="ti ti-sparkles"></i> Generate Plan
        </button>
      </div>
    </div>`;

  return State.plans.map(p => {
    const meta  = SUBJECTS[p.subject] || { color: "purple" };
    const done  = State.completed[p.id] || [];
    const pct   = Math.round(done.length / p.topics.length * 100);
    const hex   = COLOR_HEX[meta.color] || "#7C6AF7";
    const dClr  = DIFF_COLOR[p.difficulty] || "amber";

    const topicRows = p.topics.map((topic, i) => /* html */`
      <div class="topic-item">
        <div class="topic-check ${done.includes(i) ? "done" : ""}"
             onclick="toggleTopic('${p.id}',${i})">
          ${done.includes(i) ? "✓" : ""}
        </div>
        <span class="topic-name ${done.includes(i) ? "done" : ""}">${topic}</span>
        <span class="badge badge-${done.includes(i) ? "green" : "purple"}">
          ${done.includes(i) ? "Done" : "Pending"}
        </span>
      </div>`).join("");

    return /* html */`
    <div class="card mb-3">
      <div class="section-header">
        <div>
          <div class="flex gap-1 mb-1">
            <span class="badge badge-${meta.color}">${p.subject}</span>
            <span class="badge badge-${dClr}">${p.difficulty}</span>
          </div>
          <div class="section-title">${p.subject} Study Plan</div>
          <div class="text-xs text-muted mt-1">
            ${p.hoursPerDay}h/day &nbsp;·&nbsp; ${p.totalDays} days &nbsp;·&nbsp; ${pct}% complete
            ${p.goal ? `&nbsp;·&nbsp; Goal: ${p.goal}` : ""}
          </div>
        </div>
        <button class="btn btn-danger btn-sm" onclick="deletePlan('${p.id}')">
          <i class="ti ti-trash"></i> Delete
        </button>
      </div>

      <div class="progress-bar mb-3" style="height:6px">
        <div class="progress-fill" style="width:${pct}%;background:${hex}"></div>
      </div>

      ${topicRows}

      ${p.aiTip ? `<div class="ai-box mt-3"><p style="font-size:12px">${p.aiTip}</p></div>` : ""}
    </div>`;
  }).join("");
}

// ================================================================
//  ANALYTICS PAGE
// ================================================================

function renderAnalytics() {
  const doneCt    = Object.values(State.completed).flat().length;
  const subjectCt = [...new Set(State.plans.map(p => p.subject))].length;

  const days = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
  const week = getWeekStudyMinutes();
  const hasRealStudyData = State.sessionLog.length || Object.keys(State.sessions).length;
  const totalMin  = hasRealStudyData
    ? Object.values(State.sessions).reduce((a, b) => a + b, 0)
    : week.reduce((a, b) => a + b, 0);
  const todayIndex = (new Date().getDay() + 6) % 7;

  const bars = days.map((d, i) => /* html */`
    <div class="chart-bar-wrap ${i===todayIndex ? "today" : ""}">
      <div class="chart-bar-outer">
        <div class="chart-bar-inner" id="bar-${i}"
             data-min="${week[i]}"
             title="${week[i]} minutes"
             style="height:0%;background:${i===todayIndex?"var(--accent)":"var(--surface2)"}"></div>
      </div>
      <div class="chart-bar-lbl">${week[i] ? Math.round(week[i] / 60 * 10) / 10 + "h" : "0h"}</div>
      <div class="chart-bar-lbl day-label">${d}${i===todayIndex ? `<span>Today</span>` : ""}</div>
    </div>`).join("");

  const subjectProgress = State.plans.length
    ? State.plans.map(p => {
        const meta = SUBJECTS[p.subject] || { color: "purple" };
        const done = (State.completed[p.id] || []).length;
        const pct  = Math.round(done / p.topics.length * 100);
        const hex  = COLOR_HEX[meta.color] || "#7C6AF7";
        return /* html */`
        <div class="mb-2">
          <div class="flex justify-between mb-1">
            <span class="text-sm">${p.subject}</span>
            <span class="text-xs text-muted">${pct}%</span>
          </div>
          <div class="progress-bar" style="height:6px">
            <div class="progress-fill" style="width:${pct}%;background:${hex}"></div>
          </div>
        </div>`;
      }).join("")
    : `<p class="text-sm text-muted">No active plans yet.</p>`;

  return /* html */`
  <div class="grid-3 mb-3">
    <div class="card">
      <div class="text-sm text-muted mb-1">Total Study Time</div>
      <div class="stat-value" style="font-size:26px">${Math.floor(totalMin/60)}h ${totalMin%60}m</div>
    </div>
    <div class="card">
      <div class="text-sm text-muted mb-1">Topics Completed</div>
      <div class="stat-value" style="font-size:26px">${doneCt}</div>
    </div>
    <div class="card">
      <div class="text-sm text-muted mb-1">Active Subjects</div>
      <div class="stat-value" style="font-size:26px">${subjectCt}</div>
    </div>
  </div>

  <div class="row">
    <div class="col" style="flex:1.5">
      <div class="card">
        <div class="section-title mb-3">Weekly Study Hours</div>
        <div class="chart-bars" id="chart-area">${bars}</div>
      </div>
    </div>
    <div class="col">
      <div class="card">
        <div class="section-title mb-3">Progress by Subject</div>
        ${subjectProgress}
      </div>
    </div>
  </div>`;
}

function animateBars() {
  const week = getWeekStudyMinutes();
  const maxH = Math.max(...week, 1);
  week.forEach((v, i) => {
    const el = document.getElementById("bar-" + i);
    if (el) el.style.height = v ? Math.max(8, Math.round(v / maxH * 100)) + "%" : "0%";
  });
}

// ================================================================
//  ADMIN PAGE
// ================================================================

function renderAdmin() {
  const totalTopics = State.plans.reduce((a, p) => a + p.topics.length, 0);
  const doneCt = Object.values(State.completed).flat().length;
  const totalMin = Object.values(State.sessions).reduce((a, b) => a + Number(b || 0), 0);
  const progress = totalTopics ? Math.round(doneCt / totalTopics * 100) : 0;
  const localLoggedInUsers = load("asp_logged_in_users", []);

  return /* html */`
  <section class="admin-shell">
    <div class="admin-hero">
      <div>
        <span class="admin-kicker">Administrator Console</span>
        <h2>Control Panel</h2>
        <p>Manage logged-in users, create subject plans, and review app activity from one separate admin workspace.</p>
      </div>
      <button class="btn btn-ghost" onclick="navigateTo('dashboard')">
        <i class="ti ti-arrow-left"></i> Back to App
      </button>
    </div>

    <div class="admin-metrics">
      <div class="admin-metric"><span id="admin-users-count">${localLoggedInUsers.length || "-"}</span><small>Logged In Users</small></div>
      <div class="admin-metric"><span>${State.plans.length}</span><small>Subject Plans</small></div>
      <div class="admin-metric"><span>${Math.floor(totalMin / 60)}h ${totalMin % 60}m</span><small>Study Time</small></div>
      <div class="admin-metric"><span>${progress}%</span><small>Progress</small></div>
    </div>

    <div class="admin-tabs" role="tablist" aria-label="Admin sections">
      <button class="admin-tab active" data-admin-tab="users" onclick="switchAdminTab('users')"><i class="ti ti-users"></i> Users</button>
      <button class="admin-tab" data-admin-tab="add-plan" onclick="switchAdminTab('add-plan')"><i class="ti ti-plus"></i> Add Subject Plan</button>
      <button class="admin-tab" data-admin-tab="plans" onclick="switchAdminTab('plans')"><i class="ti ti-books"></i> Plans</button>
      <button class="admin-tab" data-admin-tab="system" onclick="switchAdminTab('system')"><i class="ti ti-cpu"></i> System</button>
    </div>

    <div class="admin-panel active" data-admin-panel="users">
      <div class="admin-panel-head">
        <div>
          <h3>Logged In Users</h3>
          <p>Names, IDs, and last login times for users seen by the app.</p>
        </div>
      </div>
      <div class="admin-user-list" id="admin-users">
        ${renderAdminUsers(localLoggedInUsers, "Loading users...")}
      </div>
    </div>

    <div class="admin-panel" data-admin-panel="add-plan">
      <div class="admin-panel-head">
        <div>
          <h3>Add New Subject Plan</h3>
          <p>Create a subject plan directly from the admin console.</p>
        </div>
      </div>
      <form class="admin-plan-form" onsubmit="event.preventDefault(); adminCreatePlan();">
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Subject Name</label>
            <input class="form-input" id="admin-subject" placeholder="e.g. Cloud Computing" required />
          </div>
          <div class="form-group">
            <label class="form-label">Difficulty</label>
            <select class="form-input" id="admin-difficulty">
              <option value="Beginner">Beginner</option>
              <option value="Intermediate" selected>Intermediate</option>
              <option value="Advanced">Advanced</option>
            </select>
          </div>
        </div>
        <div class="form-row">
          <div class="form-group">
            <label class="form-label">Hours / Day</label>
            <input type="number" class="form-input" id="admin-hours" value="2" min="0.5" max="12" step="0.5" />
          </div>
          <div class="form-group">
            <label class="form-label">Total Days</label>
            <input type="number" class="form-input" id="admin-days" value="30" min="7" max="180" />
          </div>
        </div>
        <div class="form-group">
          <label class="form-label">Goal</label>
          <input class="form-input" id="admin-goal" placeholder="e.g. Build a complete project" />
        </div>
        <div class="form-group">
          <label class="form-label">Topics</label>
          <textarea class="form-input admin-topics-input" id="admin-topics" placeholder="Enter one topic per line"></textarea>
        </div>
        <div class="admin-form-actions">
          <button class="btn btn-primary" type="submit"><i class="ti ti-plus"></i> Add Subject Plan</button>
          <span class="text-sm text-muted" id="admin-plan-msg"></span>
        </div>
      </form>
    </div>

    <div class="admin-panel" data-admin-panel="plans">
      <div class="admin-panel-head">
        <div>
          <h3>Subject Plans</h3>
          <p>Recently created study plans and completion status.</p>
        </div>
      </div>
      <div id="admin-plans">${renderAdminPlans()}</div>
    </div>

    <div class="admin-panel" data-admin-panel="system">
      <div class="admin-panel-head">
        <div>
          <h3>System Status</h3>
          <p>Backend and AI service information.</p>
        </div>
      </div>
      <div id="admin-status">
        <p class="text-sm text-muted">Loading server status...</p>
      </div>
      <div class="admin-subsection">
        <h4>Recent Timer Sessions</h4>
        ${renderAdminSessions()}
      </div>
    </div>
  </section>`;
}

function adminUserName(user = {}) {
  return `${user.firstName || ""} ${user.lastName || ""}`.trim() || (user.email === "admin01" ? "Admin" : "User");
}

function renderAdminUsers(users = [], empty = "No logged in users found.") {
  return users.length
    ? users.map(user => {
        const name = adminUserName(user);
        const initial = name.charAt(0).toUpperCase();
        return /* html */`
          <div class="admin-user-row">
            <div class="admin-user-avatar">${escHtml(initial)}</div>
            <div class="admin-user-main">
              <strong>${escHtml(name)}</strong>
              <span>${escHtml(user.email || "No ID")}</span>
            </div>
            <div class="admin-user-meta">
              <span class="badge badge-${user.role === "Administrator" ? "purple" : "teal"}">${escHtml(user.role || "Student")}</span>
              <small>${formatAdminDate(user.lastLogin || user.joinedDate, true)}</small>
            </div>
          </div>`;
      }).join("")
    : `<p class="text-sm text-muted">${escHtml(empty)}</p>`;
}

function renderAdminPlans() {
  return State.plans.length
    ? State.plans.slice().reverse().map(p => /* html */`
      <div class="admin-plan-row">
        <div>
          <strong>${escHtml(p.subject)}</strong>
          <span>${escHtml(p.difficulty)} - ${p.topics.length} topics - ${p.totalDays} days</span>
        </div>
        <span class="badge badge-${DIFF_COLOR[p.difficulty] || "purple"}">${Math.round(((State.completed[p.id] || []).length / p.topics.length) * 100)}%</span>
      </div>`).join("")
    : `<p class="text-sm text-muted">No subject plans created yet.</p>`;
}

function renderAdminSessions() {
  return State.sessionLog.length
    ? State.sessionLog.slice(-5).reverse().map(item => /* html */`
      <div class="topic-item">
        <i class="ti ti-clock text-muted"></i>
        <span class="topic-name">${escHtml(item.subject)} <small class="text-muted" style="display:block">${formatAdminDate(item.createdAt)}</small></span>
        <span class="topic-time">${item.minutes}m</span>
      </div>`).join("")
    : `<p class="text-sm text-muted">No timer sessions saved yet.</p>`;
}

function switchAdminTab(tab) {
  document.querySelectorAll(".admin-tab").forEach(btn => btn.classList.toggle("active", btn.dataset.adminTab === tab));
  document.querySelectorAll(".admin-panel").forEach(panel => panel.classList.toggle("active", panel.dataset.adminPanel === tab));
}

function adminCreatePlan() {
  const subject = document.getElementById("admin-subject")?.value.trim();
  const difficulty = document.getElementById("admin-difficulty")?.value || "Intermediate";
  const hours = parseFloat(document.getElementById("admin-hours")?.value) || 2;
  const days = parseInt(document.getElementById("admin-days")?.value) || 30;
  const goal = document.getElementById("admin-goal")?.value.trim() || "";
  const rawTopics = document.getElementById("admin-topics")?.value || "";
  const topics = rawTopics.split(/\r?\n|,/).map(t => t.trim()).filter(Boolean);
  const msg = document.getElementById("admin-plan-msg");

  if (!subject) {
    if (msg) msg.textContent = "Subject name is required.";
    return;
  }

  savePlan({
    subject,
    difficulty,
    hoursPerDay: hours,
    totalDays: days,
    goal,
    topics: topics.length ? topics : ["Introduction", "Core Concepts", "Practice Tasks", "Project Work", "Revision"],
    aiTip: `Admin-created plan for ${subject}.`
  });

  if (msg) msg.textContent = "Subject plan added.";
  const plansBox = document.getElementById("admin-plans");
  if (plansBox) plansBox.innerHTML = renderAdminPlans();
  setTimeout(() => {
    navigateTo("admin");
    switchAdminTab("plans");
  }, 500);
}

async function loadAdminSummary() {
  const token = localStorage.getItem("authToken");
  const usersBox = document.getElementById("admin-users");
  const statusBox = document.getElementById("admin-status");
  const countBox = document.getElementById("admin-users-count");

  if (!token) {
    const localUsers = load("asp_logged_in_users", []);
    if (usersBox) usersBox.innerHTML = renderAdminUsers(localUsers, "No logged in users found on this browser.");
    if (statusBox) statusBox.innerHTML = adminStatusHtml({ aiProvider: "Groq", aiModel: "llama-3.1-8b-instant", apiKey: "configured" });
    if (countBox) countBox.textContent = localUsers.length;
    return;
  }

  try {
    const r = await fetch(apiUrl("/api/admin/summary"), {
      headers: { "Authorization": "Bearer " + token }
    });
    if (!r.ok) throw new Error("Admin summary unavailable");
    const data = await r.json();
    const users = data.users || [];

    if (countBox) countBox.textContent = users.length;
    if (statusBox) statusBox.innerHTML = adminStatusHtml(data.totals || {});
    if (usersBox) usersBox.innerHTML = renderAdminUsers(users);
  } catch (e) {
    const localUsers = load("asp_logged_in_users", []);
    if (usersBox) usersBox.innerHTML = renderAdminUsers(localUsers, "Could not load users. Make sure the server is running and you are logged in.");
    if (statusBox) statusBox.innerHTML = `<p class="text-sm text-muted">Admin API is unavailable.</p>`;
    if (countBox) countBox.textContent = localUsers.length || "-";
  }
}
function adminStatusHtml(status) {
  return /* html */`
    <div class="topic-item">
      <i class="ti ti-sparkles text-muted"></i>
      <span class="topic-name">AI Provider</span>
      <span class="topic-time">${escHtml(status.aiProvider || "Groq")}</span>
    </div>
    <div class="topic-item">
      <i class="ti ti-cpu text-muted"></i>
      <span class="topic-name">AI Model</span>
      <span class="topic-time">${escHtml(status.aiModel || "llama-3.1-8b-instant")}</span>
    </div>
    <div class="topic-item">
      <i class="ti ti-key text-muted"></i>
      <span class="topic-name">API Key</span>
      <span class="topic-time">${escHtml(status.apiKey || "configured")}</span>
    </div>`;
}

function formatAdminDate(value, short = false) {
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleDateString([], short
    ? { month: "short", day: "numeric" }
    : { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

// ================================================================
//  TIMER PAGE
// ================================================================

let _timerInterval = null;
let _timerSec      = 0;
let _timerLoggedSec = 0;
let _timerRunning  = false;
let _timerSubject  = "";
let _timerNotice   = "Ready to focus";

function renderTimer() {
  const subjectOptions = State.plans
    .map(p => `<option value="${p.subject}" ${p.subject === _timerSubject ? "selected" : ""}>${p.subject}</option>`)
    .join("");

  const sessionLog = State.sessionLog.length
    ? State.sessionLog.slice(-8).reverse().map(item => {
        const when = new Date(item.createdAt);
        const label = Number.isNaN(when.getTime()) ? "" : when.toLocaleString([], {
          month: "short", day: "numeric", hour: "2-digit", minute: "2-digit"
        });
        return /* html */`
        <div class="topic-item">
          <i class="ti ti-clock text-muted"></i>
          <span class="topic-name">${item.subject}<small class="text-muted" style="display:block">${label}</small></span>
          <span class="topic-time">${Math.floor(item.minutes/60)}h ${item.minutes%60}m</span>
        </div>`;
      }).join("")
    : `<p class="text-sm text-muted">No sessions yet. Start the timer to log study time.</p>`;

  const h = pad(Math.floor(_timerSec / 3600));
  const m = pad(Math.floor((_timerSec % 3600) / 60));
  const s = pad(_timerSec % 60);

  return /* html */`
  <div style="max-width:440px;margin:0 auto">
    <div class="card mb-3" style="text-align:center;padding:36px 24px">
      <div class="timer-display" id="t-display">${h}:${m}:${s}</div>
      <div class="timer-status" id="t-status">${_timerRunning ? "Studying..." : _timerNotice}</div>

      <div style="margin:24px 0">
        <select class="form-input" id="t-subject" style="text-align:center">
          <option value="">Select subject…</option>
          ${subjectOptions}
        </select>
      </div>

      <div class="flex gap-2 justify-center">
        <button class="btn btn-primary" id="t-toggle" onclick="toggleTimer()">
          <i class="ti ${_timerRunning ? "ti-player-pause" : "ti-player-play"}"></i> ${_timerRunning ? "Pause" : (_timerSec ? "Continue" : "Start")}
        </button>
        <button class="btn" onclick="resetTimer()">
          <i class="ti ti-refresh"></i> Reset
        </button>
      </div>
    </div>

    <div class="card">
      <div class="section-title mb-2">Session Log</div>
      ${sessionLog}
    </div>
  </div>`;
}

function toggleTimer() {
  if (_timerRunning) {
    // Pause
    clearInterval(_timerInterval);
    _timerRunning = false;
    const subj = document.getElementById("t-subject")?.value;
    _timerSubject = subj || _timerSubject;
    const delta = _timerSec - _timerLoggedSec;
    const mins = logStudySession(_timerSubject, delta, "pause");
    _timerLoggedSec = _timerSec;
    _timerNotice = mins ? "Paused - session saved" : "Paused - select a subject to save";
    setBtn("t-toggle", "ti-player-play", "Continue");
    setTxt("t-status", _timerNotice);
    navigateTo("timer");
  } else {
    // Start
    _timerSubject = document.getElementById("t-subject")?.value || _timerSubject;
    _timerNotice = "Studying...";
    _timerRunning = true;
    _timerInterval = setInterval(() => {
      _timerSec++;
      const h = pad(Math.floor(_timerSec / 3600));
      const m = pad(Math.floor((_timerSec % 3600) / 60));
      const s = pad(_timerSec % 60);
      setTxt("t-display", `${h}:${m}:${s}`);
    }, 1000);
    setBtn("t-toggle", "ti-player-pause", "Pause");
    setTxt("t-status", "Studying…");
  }
}

function resetTimer() {
  clearInterval(_timerInterval);
  const subj = document.getElementById("t-subject")?.value;
  _timerSubject = subj || _timerSubject;
  const delta = _timerSec - _timerLoggedSec;
  const mins = logStudySession(_timerSubject, delta, "reset");
  _timerRunning = false;
  _timerSec     = 0;
  _timerLoggedSec = 0;
  _timerNotice = mins ? "Reset - session saved" : "Ready to focus";
  setTxt("t-display", "00:00:00");
  setBtn("t-toggle", "ti-player-play", "Start");
  setTxt("t-status", _timerNotice);
  navigateTo("timer");
}

function pad(n) { return String(n).padStart(2, "0"); }
function setTxt(id, txt) { const el = document.getElementById(id); if (el) el.textContent = txt; }
function setBtn(id, icon, label) {
  const el = document.getElementById(id);
  if (el) el.innerHTML = `<i class="ti ${icon}"></i> ${label}`;
}

// ================================================================
//  AI COACH PAGE
// ================================================================

function renderAI() {
  const quickPrompts = [
    "Explain Dynamic Programming simply",
    "Study tips for exams",
    "How to stay motivated?",
    "Best resources for Machine Learning",
    "How to do revision effectively?"
  ];

  const msgHtml = State.chatHistory.map(m => m.role === "user"
    ? /* html */`<div style="background:var(--surface2);border:1px solid var(--border);
        border-radius:var(--radius);padding:12px 14px;align-self:flex-end;max-width:80%">
        <p style="font-size:13px">${escHtml(m.content)}</p></div>`
    : /* html */`<div class="ai-box"><p>${m.content}</p></div>`
  ).join("");

  return /* html */`
  <div style="max-width:660px;margin:0 auto">

    <div class="card mb-3">
      <div class="section-title mb-1">AI Study Coach</div>
      <p class="text-sm text-muted">Powered by Groq AI. Ask anything about your subjects, get study tips, or request explanations.</p>
    </div>

    <div id="chat-messages"
         style="display:flex;flex-direction:column;gap:10px;margin-bottom:14px;min-height:160px">
      <div class="ai-box">
        <p>Hello! I'm your AI Study Coach. I can help with study strategies, explain concepts, or review your progress. What would you like to work on today?</p>
      </div>
      ${msgHtml}
    </div>

    <div id="chat-loader" style="display:none" class="mb-2">
      <div class="ai-box">
        <div class="dot-loader"><span></span><span></span><span></span></div>
      </div>
    </div>

    <div class="flex gap-2 mb-2">
      <input class="form-input" type="text" id="chat-input"
             placeholder="Ask your study coach…"
             onkeydown="if(event.key==='Enter') sendChat()" />
      <button class="btn btn-primary" onclick="sendChat()">
        <i class="ti ti-send"></i>
      </button>
    </div>

    <div class="flex flex-wrap gap-1">
      ${quickPrompts.map(q =>
        `<button class="btn btn-sm" onclick="quickSend('${q}')">${q}</button>`
      ).join("")}
    </div>
  </div>`;
}

function quickSend(msg) {
  const inp = document.getElementById("chat-input");
  if (inp) { inp.value = msg; sendChat(); }
}

// AI calls are handled by the backend so API keys never appear in the browser.

async function sendChat() {
  const inp = document.getElementById("chat-input");
  const msg = inp?.value?.trim();
  if (!msg) return;
  inp.value = "";

  State.chatHistory.push({ role: "user", content: msg });
  show("chat-loader");

  const context = State.plans.length
    ? `User's active study plans: ${State.plans.map(p => `${p.subject} (${p.difficulty})`).join(", ")}.`
    : "";

  try {
    const r = await fetch(apiUrl("/api/chat"), {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(localStorage.getItem("authToken") ? { "Authorization": "Bearer " + localStorage.getItem("authToken") } : {}) },
      body: JSON.stringify({ message: msg, history: State.chatHistory, context }),
      signal: AbortSignal.timeout(12000)
    });
    if (!r.ok) {
      const d = await r.json().catch(() => ({}));
      throw new Error(d.error || "AI service unavailable.");
    }
    const d = await r.json();
    const reply = d.reply;

    State.chatHistory.push({ role: "assistant", content: reply });
  } catch (err) {
    console.error("Chat error:", err);
    State.chatHistory.push({ role: "assistant", content: "⚠️ Could not connect to AI. Please check your internet and try again." });
  }

  hide("chat-loader");
  navigateTo("ai");
  setTimeout(() => {
    const msgs = document.getElementById("chat-messages");
    if (msgs) msgs.scrollTop = msgs.scrollHeight;
  }, 60);
}

// ================================================================
//  MODAL CONTROLS
// ================================================================

function openModal() {
  document.getElementById("modal-overlay").style.display = "flex";
  document.getElementById("modal-ai-result").style.display = "none";
  resetGenBtn();
}

function closeModal() {
  document.getElementById("modal-overlay").style.display = "none";
}

function overlayClose(e) {
  if (e.target === document.getElementById("modal-overlay")) closeModal();
}

function toggleCustomField(sel) {
  document.getElementById("custom-field").style.display =
    sel.value === "custom" ? "block" : "none";
}

function selectSubject(name) {
  openModal();
  document.getElementById("f-subject").value = name;
}

function openCustomModal() {
  openModal();
  document.getElementById("f-subject").value = "custom";
  document.getElementById("custom-field").style.display = "block";
}

function resetGenBtn() {
  const btn = document.getElementById("gen-btn");
  if (btn) {
    btn.disabled = false;
    btn.innerHTML = `<i class="ti ti-sparkles"></i> Generate with AI`;
  }
}

// ================================================================
//  GENERATE PLAN  (AI-powered via backend)
// ================================================================

async function generatePlan() {
  const subjectVal = document.getElementById("f-subject").value;
  const subject    = subjectVal === "custom"
    ? (document.getElementById("f-custom").value.trim() || "Custom Subject")
    : subjectVal;
  const difficulty = document.getElementById("f-difficulty").value;
  const hours      = parseFloat(document.getElementById("f-hours").value) || 2;
  const days       = parseInt(document.getElementById("f-days").value) || 30;
  const goal       = document.getElementById("f-goal").value.trim();

  // Lock button
  const btn = document.getElementById("gen-btn");
  btn.disabled = true;
  btn.innerHTML = `<div class="dot-loader"><span></span><span></span><span></span></div>`;

  const resultBox  = document.getElementById("modal-ai-result");
  const resultText = document.getElementById("modal-ai-text");
  resultBox.style.display = "block";
  resultText.textContent  = "Generating your personalised plan…";

  const builtIn = SUBJECTS[subject]?.topics || [];

  try {
    let topics, aiTip;

    // Try backend /api/generate first
    try {
      const r = await fetch(apiUrl("/api/generate"), {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(localStorage.getItem("authToken") ? { "Authorization": "Bearer " + localStorage.getItem("authToken") } : {}) },
        body: JSON.stringify({ subject, difficulty, hours, days, goal, builtIn })
      });
      if (r.ok) {
        const d = await r.json();
        topics = d.topics;
        aiTip  = d.tip;
      }
    } catch { /* backend unavailable */ }

    if (!topics || !topics.length) throw new Error("No topics");

    savePlan({ subject, difficulty, hoursPerDay: hours, totalDays: days, goal, topics, aiTip });
    resultText.textContent = "✓ " + (aiTip || "Your personalised plan is ready! Check the Study Plan tab.");
    setTimeout(() => { closeModal(); navigateTo("planner"); }, 1600);

  } catch {
    // Final fallback: use built-in curriculum
    const topics = builtIn.length
      ? builtIn
      : ["Introduction","Core Concepts","Fundamentals","Practice","Advanced Topics","Projects","Review"];
    savePlan({ subject, difficulty, hoursPerDay: hours, totalDays: days, goal, topics,
               aiTip: `Stay consistent with ${hours}h daily to master ${subject}!` });
    resultText.textContent = "✓ Plan created with built-in curriculum!";
    setTimeout(() => { closeModal(); navigateTo("planner"); }, 1400);
  }

  resetGenBtn();
}

function savePlan({ subject, difficulty, hoursPerDay, totalDays, goal, topics, aiTip }) {
  State.plans.push({
    id: Date.now().toString(),
    subject, difficulty, hoursPerDay, totalDays, goal, topics, aiTip,
    createdAt: new Date().toISOString()
  });
  State.save();
}

// ================================================================
//  TOPIC TOGGLE & DELETE
// ================================================================

function toggleTopic(planId, idx) {
  if (!State.completed[planId]) State.completed[planId] = [];
  const arr = State.completed[planId];
  const pos = arr.indexOf(idx);
  pos > -1 ? arr.splice(pos, 1) : arr.push(idx);
  State.save();
  navigateTo(State.page);
}

function deletePlan(planId) {
  if (!confirm("Delete this study plan? This cannot be undone.")) return;
  State.plans = State.plans.filter(p => p.id !== planId);
  delete State.completed[planId];
  State.save();
  navigateTo(State.page);
}

// ================================================================
//  HELPERS
// ================================================================

function show(id) { const el = document.getElementById(id); if (el) el.style.display = "block"; }
function hide(id) { const el = document.getElementById(id); if (el) el.style.display = "none"; }

function escHtml(str) {
  return str.replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

// ================================================================
//  BOOT
// ================================================================
navigateTo(isAdminUser() || window.location.hash === "#admin" ? "admin" : "dashboard");
// ── Load profile into topbar ──
(function loadTopbarProfile() {
  const profile = JSON.parse(localStorage.getItem('userProfile') || '{}');
  const avatarEl = document.getElementById('topbar-avatar');
  const nameEl   = document.getElementById('topbar-name');

  if (!avatarEl) return;

  if (profile.firstName) {
    const initials = (profile.firstName.charAt(0) + (profile.lastName ? profile.lastName.charAt(0) : '')).toUpperCase();
    nameEl.textContent = profile.firstName;

    if (profile.avatarImg) {
      avatarEl.innerHTML = `<img src="${profile.avatarImg}" alt="avatar"/>`;
    } else {
      avatarEl.textContent = initials;
    }
  }
})();
