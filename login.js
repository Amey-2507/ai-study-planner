/* ===================================================
   AUTH PAGE — login.js  (Secure Edition)
   Talks to Express backend with JWT auth.
   Falls back to USERS_DB for offline/static mode.
=================================================== */

// ── Offline fallback (used when server not running) ─────────
// Add client usernames/passwords here for static/offline mode only.
// When server.js is running, these are ignored — the server DB is used.
const OFFLINE_USERS = [
  { email: "alice@example.com", password: "Alice@1234", firstName: "Alice", lastName: "Smith",  role: "Student" },
  { email: "bob@example.com",   password: "Bob@5678",   firstName: "Bob",   lastName: "Johnson",role: "Student" },
  { email: "admin01",           password: "12345678",   firstName: "Admin", lastName: "",       role: "Administrator" },
];
const ADMIN_ID = "admin01";
const ADMIN_PASSWORD = "12345678";

function isAdminProfile(profile = {}) {
  return (profile.email || "").toLowerCase() === ADMIN_ID || profile.role === "Administrator";
}

function isFixedAdminLogin(email, password) {
  return email.toLowerCase() === ADMIN_ID && password === ADMIN_PASSWORD;
}

function saveFixedAdminSession() {
  const profile = {
    firstName: "Admin",
    lastName: "",
    email: ADMIN_ID,
    role: "Administrator",
    joinedDate: localStorage.getItem("joined_" + ADMIN_ID) || new Date().toISOString(),
    avatar: "A",
    avatarImg: null,
    provider: "fixed-admin"
  };
  if (!localStorage.getItem("joined_" + ADMIN_ID)) localStorage.setItem("joined_" + ADMIN_ID, profile.joinedDate);
  saveSession(null, profile);
}

function rememberLoggedInUser(profile = {}) {
  const users = JSON.parse(localStorage.getItem("asp_logged_in_users") || "[]");
  const email = (profile.email || "").toLowerCase();
  if (!email) return;
  const next = [
    { ...profile, email, lastLogin: new Date().toISOString() },
    ...users.filter(user => (user.email || "").toLowerCase() !== email)
  ].slice(0, 20);
  localStorage.setItem("asp_logged_in_users", JSON.stringify(next));
}

// ── Auth helpers ─────────────────────────────────────────────
function saveSession(token, profile) {
  if (token) localStorage.setItem("authToken", token);
  localStorage.setItem("userProfile", JSON.stringify(profile));
  localStorage.setItem("isLoggedIn", "true");
  rememberLoggedInUser(profile);
}

function getAuthHeaders() {
  const token = localStorage.getItem("authToken");
  return token ? { "Content-Type": "application/json", "Authorization": `Bearer ${token}` }
               : { "Content-Type": "application/json" };
}

// ── Try backend, fall back to offline ───────────────────────
async function tryServerLogin(email, password) {
  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      signal: AbortSignal.timeout(4000)
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Login failed." };
    return { ok: true, token: data.token, profile: data.profile, message: data.message };
  } catch {
    return null; // server unreachable → use offline fallback
  }
}

async function tryServerRegister(firstName, lastName, email, password) {
  try {
    const res = await fetch("/api/auth/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ firstName, lastName, email, password }),
      signal: AbortSignal.timeout(4000)
    });
    const data = await res.json();
    if (!res.ok) return { ok: false, error: data.error || "Registration failed." };
    return { ok: true, token: data.token, profile: data.profile };
  } catch {
    return null;
  }
}

// ════════════════════════════════════════════════════════════
//  UI HELPERS
// ════════════════════════════════════════════════════════════

function switchTab(tab) {
  const loginPanel  = document.getElementById("panel-login");
  const signupPanel = document.getElementById("panel-signup");
  const loginTab    = document.getElementById("tab-login");
  const signupTab   = document.getElementById("tab-signup");
  const indicator   = document.getElementById("tab-indicator");
  clearAlerts();
  if (tab === "login") {
    loginPanel.classList.add("active");   signupPanel.classList.remove("active");
    loginTab.classList.add("active");     signupTab.classList.remove("active");
    loginTab.setAttribute("aria-selected","true"); signupTab.setAttribute("aria-selected","false");
    indicator.classList.remove("right");
  } else {
    signupPanel.classList.add("active");  loginPanel.classList.remove("active");
    signupTab.classList.add("active");    loginTab.classList.remove("active");
    signupTab.setAttribute("aria-selected","true"); loginTab.setAttribute("aria-selected","false");
    indicator.classList.add("right");
  }
}

function togglePw(inputId, btn) {
  const input = document.getElementById(inputId);
  const isText = input.type === "text";
  input.type = isText ? "password" : "text";
  btn.setAttribute("aria-label", isText ? "Show password" : "Hide password");
  btn.querySelector("svg").innerHTML = isText
    ? `<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/>`
    : `<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
       <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
       <line x1="1" y1="1" x2="23" y2="23"/>`;
}

function checkStrength(pw) {
  const fill = document.getElementById("strength-fill");
  const label = document.getElementById("strength-label");
  let s = 0;
  if (pw.length >= 8) s++; if (/[A-Z]/.test(pw)) s++; if (/[0-9]/.test(pw)) s++;
  if (/[^A-Za-z0-9]/.test(pw)) s++; if (pw.length >= 12) s++;
  const L = [
    { p:"0%",c:"",t:"" }, { p:"25%",c:"#e24b4a",t:"Weak" }, { p:"50%",c:"#f59e0b",t:"Fair" },
    { p:"75%",c:"#3b82f6",t:"Good" }, { p:"90%",c:"#1a9e6e",t:"Strong" }, { p:"100%",c:"#1a9e6e",t:"Very strong" }
  ];
  const lvl = L[Math.min(s,5)];
  fill.style.width = pw.length ? lvl.p : "0%"; fill.style.background = lvl.c;
  label.textContent = pw.length ? lvl.t : ""; label.style.color = lvl.c;
}

function isValidEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()); }

function showAlert(id, type, msg) {
  const el = document.getElementById(id);
  el.className = `alert ${type}`; el.textContent = msg; el.classList.remove("hidden");
}

function clearAlerts() {
  ["login-alert","signup-alert"].forEach(id => {
    const el = document.getElementById(id);
    if (el) { el.className = "alert hidden"; el.textContent = ""; }
  });
  document.querySelectorAll("input.error").forEach(i => i.classList.remove("error"));
}

function setLoading(btnId, on) {
  const btn = document.getElementById(btnId);
  btn.disabled = on;
  btn.querySelector(".btn-loader").classList.toggle("hidden", !on);
  btn.querySelector(".btn-text").style.opacity = on ? "0" : "1";
}

function getInitials(f, l) { return (f.charAt(0) + (l ? l.charAt(0) : "")).toUpperCase(); }

// ════════════════════════════════════════════════════════════
//  LOGIN
// ════════════════════════════════════════════════════════════

async function handleLogin() {
  clearAlerts();
  const email    = document.getElementById("login-email").value.trim();
  const password = document.getElementById("login-password").value;
  const remember = document.getElementById("remember-me").checked;

  if (!email) { document.getElementById("login-email").classList.add("error"); showAlert("login-alert","error","Please enter your email or admin ID."); return; }
  if (email.toLowerCase() !== ADMIN_ID && !isValidEmail(email)) { document.getElementById("login-email").classList.add("error"); showAlert("login-alert","error","Please enter a valid email or admin ID."); return; }
  if (!password) { document.getElementById("login-password").classList.add("error"); showAlert("login-alert","error","Please enter your password."); return; }

  setLoading("login-btn", true);

  // ── Try server first ──
  const serverResult = await tryServerLogin(email, password);

  if (serverResult === null) {
    // Server unreachable → offline fallback
    const match = OFFLINE_USERS.find(u => u.email.toLowerCase() === email.toLowerCase() && u.password === password);
    if (!match) {
      setLoading("login-btn", false);
      document.getElementById("login-password").classList.add("error");
      showAlert("login-alert","error","Incorrect email or password.");
      return;
    }
    const profile = { firstName: match.firstName, lastName: match.lastName, email: match.email,
      role: match.role, joinedDate: localStorage.getItem("joined_"+match.email) || new Date().toISOString(),
      avatar: getInitials(match.firstName, match.lastName), avatarImg: null, provider: "offline" };
    if (!localStorage.getItem("joined_"+match.email)) localStorage.setItem("joined_"+match.email, profile.joinedDate);
    saveSession(null, profile);
  } else if (!serverResult.ok) {
    if (isFixedAdminLogin(email, password)) {
      saveFixedAdminSession();
    } else {
    setLoading("login-btn", false);
    document.getElementById("login-password").classList.add("error");
    showAlert("login-alert","error", serverResult.error);
    return;
    }
  } else {
    saveSession(serverResult.token, serverResult.profile);
  }

  if (remember) { localStorage.setItem("rememberedEmail", email); } else { localStorage.removeItem("rememberedEmail"); }
  setLoading("login-btn", false);
  showAlert("login-alert","success","✓ Signed in! Redirecting…");
  const profile = JSON.parse(localStorage.getItem("userProfile") || "{}");
  setTimeout(() => { window.location.href = isAdminProfile(profile) ? "index.html#admin" : "index.html"; }, 1000);
}

// ════════════════════════════════════════════════════════════
//  SIGNUP
// ════════════════════════════════════════════════════════════

async function handleSignup() {
  clearAlerts();
  const fname    = document.getElementById("signup-fname").value.trim();
  const lname    = document.getElementById("signup-lname").value.trim();
  const email    = document.getElementById("signup-email").value.trim();
  const password = document.getElementById("signup-password").value;
  const confirm  = document.getElementById("signup-confirm").value;
  const agreed   = document.getElementById("agree-terms").checked;

  if (!fname) { document.getElementById("signup-fname").classList.add("error"); showAlert("signup-alert","error","First name required."); return; }
  if (!email || !isValidEmail(email)) { document.getElementById("signup-email").classList.add("error"); showAlert("signup-alert","error","Valid email required."); return; }
  if (password.length < 8) { document.getElementById("signup-password").classList.add("error"); showAlert("signup-alert","error","Password must be at least 8 characters."); return; }
  if (password !== confirm) { document.getElementById("signup-confirm").classList.add("error"); showAlert("signup-alert","error","Passwords do not match."); return; }
  if (!agreed) { showAlert("signup-alert","error","Please accept the Terms of Service."); return; }

  setLoading("signup-btn", true);

  const serverResult = await tryServerRegister(fname, lname, email, password);

  if (serverResult === null) {
    // Offline: just save session locally
    const profile = { firstName: fname, lastName: lname, email, joinedDate: new Date().toISOString(),
      avatar: getInitials(fname, lname), avatarImg: null, provider: "offline" };
    saveSession(null, profile);
  } else if (!serverResult.ok) {
    setLoading("signup-btn", false);
    showAlert("signup-alert","error", serverResult.error);
    return;
  } else {
    saveSession(serverResult.token, serverResult.profile);
  }

  setLoading("signup-btn", false);
  showAlert("signup-alert","success",`✓ Account created for ${fname}! Redirecting…`);
  setTimeout(() => { window.location.href = "index.html"; }, 1000);
}

function socialLogin(provider) { alert(`${provider} OAuth — connect your OAuth endpoint here.`); }

(function init() {
  const remembered = localStorage.getItem("rememberedEmail");
  if (remembered) {
    const el = document.getElementById("login-email"), cb = document.getElementById("remember-me");
    if (el) el.value = remembered; if (cb) cb.checked = true;
  }
  document.getElementById("tab-indicator").classList.remove("right");
})();
