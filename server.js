/* =============================================================
   AI STUDY PLANNER — server.js
   AI Provider : Groq
   Security    : bcrypt + JWT + CORS + Rate Limiting
   Database    : users.json
============================================================= */
"use strict";

const express = require("express");
const path    = require("path");
const https   = require("https");
const fs      = require("fs");
const bcrypt  = require("bcryptjs");
const jwt     = require("jsonwebtoken");
const cors    = require("cors");

const app  = express();
const PORT = process.env.PORT || 3000;

const JWT_SECRET     = process.env.JWT_SECRET || "study_planner_jwt_secret_change_in_prod";
const JWT_EXPIRES_IN = "7d";
const BCRYPT_ROUNDS  = 12;
const DB_PATH        = path.join(__dirname, "users.json");
const ADMIN_ID       = "admin01";
const ADMIN_PASSWORD = "12345678";

function loadLocalEnv() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  lines.forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) return;
    const eq = trimmed.indexOf("=");
    if (eq === -1) return;
    const key = trimmed.slice(0, eq).trim();
    const value = trimmed.slice(eq + 1).trim().replace(/^["']|["']$/g, "");
    if (key && process.env[key] === undefined) process.env[key] = value;
  });
}
loadLocalEnv();

// AI Provider Config
const GROQ_API_KEY = process.env.GROQ_API_KEY || "";
const GROQ_MODEL   = process.env.GROQ_MODEL || "llama-3.1-8b-instant";
const GROQ_HOST    = "api.groq.com";
const GROQ_PATH    = "/openai/v1/chat/completions";

// ================================================================
//  DATABASE HELPERS
// ================================================================
function readDB() {
  try {
    if (!fs.existsSync(DB_PATH)) {
      fs.writeFileSync(DB_PATH, JSON.stringify({ users: {} }, null, 2));
    }
    return JSON.parse(fs.readFileSync(DB_PATH, "utf8"));
  } catch { return { users: {} }; }
}
function writeDB(data)      { fs.writeFileSync(DB_PATH, JSON.stringify(data, null, 2)); }
function getUser(email)     { return readDB().users[email.toLowerCase()] || null; }
function saveUser(email, d) { const db = readDB(); db.users[email.toLowerCase()] = d; writeDB(db); }
function deleteUser(email)  { const db = readDB(); delete db.users[email.toLowerCase()]; writeDB(db); }
function adminProfile() {
  return {
    firstName: "Admin",
    lastName: "",
    email: ADMIN_ID,
    role: "Administrator",
    joinedDate: "2026-05-15T00:00:00.000Z",
    bio: "",
    avatarImg: null
  };
}

function isAdminId(email) {
  return (email || "").toLowerCase().trim() === ADMIN_ID;
}

// ================================================================
//  MIDDLEWARE
// ================================================================
app.use(cors({
  origin: "*",
  methods: ["GET", "POST", "PUT", "DELETE"],
  allowedHeaders: ["Content-Type", "Authorization"]
}));
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname)));

// ================================================================
//  RATE LIMITER
// ================================================================
const loginAttempts = new Map();
function isRateLimited(ip) {
  const now = Date.now();
  const rec = loginAttempts.get(ip) || { count: 0, first: now };
  if (now - rec.first > 15 * 60 * 1000) {
    loginAttempts.set(ip, { count: 1, first: now });
    return false;
  }
  rec.count++;
  loginAttempts.set(ip, rec);
  return rec.count > 5;
}

// ================================================================
//  JWT MIDDLEWARE
// ================================================================
function requireAuth(req, res, next) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer "))
    return res.status(401).json({ error: "Authentication required." });
  try {
    req.user = jwt.verify(header.split(" ")[1], JWT_SECRET);
    next();
  } catch (e) {
    res.status(401).json({
      error: e.name === "TokenExpiredError" ? "Session expired." : "Invalid token."
    });
  }
}

// ================================================================
//  VALIDATION
// ================================================================
const isValidEmail = e => typeof e === "string" && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.trim()) && e.length <= 254;
const isValidPw    = p => typeof p === "string" && p.length >= 8 && p.length <= 128;
const isValidName  = n => typeof n === "string" && n.trim().length >= 1 && n.trim().length <= 50;
const sanitize     = s => typeof s === "string" ? s.trim().replace(/<[^>]*>/g, "") : "";

// ================================================================
//  GROQ AI HELPER
// ================================================================
function callGroq({ systemPrompt, userMessage, history = [], maxTokens = 1000 }) {
  return new Promise((resolve, reject) => {
    if (!GROQ_API_KEY) return reject(new Error("Groq API key missing. Set GROQ_API_KEY."));

    const messages = [
      { role: "system", content: systemPrompt },
      ...history
        .filter(m => m.role === "user" || m.role === "assistant")
        .map(m => ({ role: m.role, content: String(m.content) })),
      { role: "user", content: userMessage }
    ];

    const bodyStr = JSON.stringify({
      model: GROQ_MODEL,
      messages,
      max_tokens: maxTokens,
      temperature: 0.7
    });

    const options = {
      hostname: GROQ_HOST,
      path    : GROQ_PATH,
      method  : "POST",
      headers : {
        "Authorization" : `Bearer ${GROQ_API_KEY}`,
        "Content-Type"  : "application/json",
        "Content-Length": Buffer.byteLength(bodyStr)
      }
    };

    const req = https.request(options, (res) => {
      let data = "";
      res.on("data", chunk => { data += chunk; });
      res.on("end", () => {
        try {
          const parsed = JSON.parse(data);
          if (parsed.error) return reject(new Error(parsed.error.message || "Groq error"));
          const text = parsed.choices?.[0]?.message?.content;
          if (!text) return reject(new Error("Empty Groq response"));
          resolve(text);
        } catch (e) { reject(e); }
      });
    });

    req.on("error", reject);
    req.write(bodyStr);
    req.end();
  });
}

// ================================================================
//  AUTH ROUTES
// ================================================================

app.post("/api/auth/register", async (req, res) => {
  const { firstName, lastName, email, password } = req.body;
  if (!isValidName(firstName)) return res.status(400).json({ error: "First name is required." });
  if (!isValidEmail(email))    return res.status(400).json({ error: "A valid email is required." });
  if (!isValidPw(password))    return res.status(400).json({ error: "Password must be 8-128 characters." });
  try {
    if (isAdminId(email)) return res.status(409).json({ error: "This ID is reserved for the fixed admin login." });
    if (getUser(email)) return res.status(409).json({ error: "An account with this email already exists." });
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const user = {
      firstName: sanitize(firstName), lastName: sanitize(lastName || ""),
      email: email.toLowerCase().trim(), passwordHash,
      joinedDate: new Date().toISOString(), bio: "", avatarImg: null
    };
    saveUser(email, user);
    const token = jwt.sign(
      { email: user.email, firstName: user.firstName, lastName: user.lastName },
      JWT_SECRET, { expiresIn: JWT_EXPIRES_IN }
    );
    const { passwordHash: _, ...profile } = user;
    res.status(201).json({ token, profile });
  } catch (e) {
    console.error("[register]", e);
    res.status(500).json({ error: "Registration failed." });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const ip = req.ip || req.connection.remoteAddress;
  if (isRateLimited(ip)) return res.status(429).json({ error: "Too many attempts. Wait 15 minutes." });
  const { email, password } = req.body;
  if (!password)            return res.status(400).json({ error: "Password required." });
  try {
    if (isAdminId(email) && password === ADMIN_PASSWORD) {
      loginAttempts.delete(ip);
      const profile = { ...adminProfile(), lastLogin: new Date().toISOString() };
      const token = jwt.sign(
        { email: profile.email, firstName: profile.firstName, lastName: profile.lastName, role: profile.role },
        JWT_SECRET, { expiresIn: JWT_EXPIRES_IN }
      );
      return res.json({ token, profile, message: "Welcome back, Admin!" });
    }
    if (!isValidEmail(email)) return res.status(400).json({ error: "Valid email or admin ID required." });
    const DUMMY = "$2b$12$invalidhashfortimingprotectionXXXXXXXXXXXXXXXX";
    const user  = getUser(email);
    const match = await bcrypt.compare(password, user ? user.passwordHash : DUMMY);
    if (!user || !match) return res.status(401).json({ error: "Incorrect email or password." });
    loginAttempts.delete(ip);
    const updated = { ...user, lastLogin: new Date().toISOString() };
    saveUser(user.email, updated);
    const token = jwt.sign(
      { email: updated.email, firstName: updated.firstName, lastName: updated.lastName, role: updated.role || "Student" },
      JWT_SECRET, { expiresIn: JWT_EXPIRES_IN }
    );
    const { passwordHash: _, ...profile } = updated;
    res.json({ token, profile, message: `Welcome back, ${updated.firstName}!` });
  } catch (e) {
    console.error("[login]", e);
    res.status(500).json({ error: "Login failed." });
  }
});

app.get("/api/auth/me", requireAuth, (req, res) => {
  const user = getUser(req.user.email);
  if (!user) return res.status(404).json({ error: "User not found." });
  const { passwordHash: _, ...profile } = user;
  res.json({ profile });
});

app.put("/api/auth/profile", requireAuth, async (req, res) => {
  const { firstName, lastName, bio, avatarImg } = req.body;
  if (!isValidName(firstName)) return res.status(400).json({ error: "First name is required." });
  try {
    const user = getUser(req.user.email);
    if (!user) return res.status(404).json({ error: "User not found." });
    const updated = {
      ...user,
      firstName: sanitize(firstName), lastName: sanitize(lastName || ""),
      bio: sanitize(bio || "").slice(0, 500), avatarImg: avatarImg || user.avatarImg || null
    };
    saveUser(req.user.email, updated);
    const { passwordHash: _, ...profile } = updated;
    res.json({ profile, message: "Profile updated." });
  } catch (e) {
    console.error("[profile]", e);
    res.status(500).json({ error: "Update failed." });
  }
});

app.post("/api/auth/change-password", requireAuth, async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  if (!currentPassword)        return res.status(400).json({ error: "Current password required." });
  if (!isValidPw(newPassword)) return res.status(400).json({ error: "New password must be 8-128 chars." });
  try {
    const user  = getUser(req.user.email);
    if (!user)  return res.status(404).json({ error: "User not found." });
    const match = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!match) return res.status(401).json({ error: "Current password is incorrect." });
    saveUser(req.user.email, { ...user, passwordHash: await bcrypt.hash(newPassword, BCRYPT_ROUNDS) });
    res.json({ message: "Password updated successfully." });
  } catch (e) {
    console.error("[change-password]", e);
    res.status(500).json({ error: "Password change failed." });
  }
});

app.delete("/api/auth/account", requireAuth, async (req, res) => {
  const { password } = req.body;
  if (!password) return res.status(400).json({ error: "Password confirmation required." });
  try {
    const user  = getUser(req.user.email);
    if (!user)  return res.status(404).json({ error: "User not found." });
    const match = await bcrypt.compare(password, user.passwordHash);
    if (!match) return res.status(401).json({ error: "Incorrect password." });
    deleteUser(req.user.email);
    res.json({ message: "Account deleted." });
  } catch (e) {
    console.error("[delete]", e);
    res.status(500).json({ error: "Deletion failed." });
  }
});

// ================================================================
//  ADMIN ROUTES
// ================================================================

app.get("/api/admin/summary", requireAuth, (req, res) => {
  if (!isAdminId(req.user.email)) return res.status(403).json({ error: "Admin access required." });
  try {
    const db = readDB();
    const users = [
      { ...adminProfile(), lastLogin: new Date().toISOString() },
      ...Object.values(db.users || {}).filter(user => user.lastLogin)
    ].map(user => ({
      firstName: user.firstName,
      lastName : user.lastName,
      email    : user.email,
      joinedDate: user.joinedDate,
      lastLogin : user.lastLogin || null,
      bio      : user.bio || ""
    }));

    res.json({
      users,
      totals: {
        users: users.length,
        aiProvider: "Groq",
        aiModel: GROQ_MODEL,
        apiKey: GROQ_API_KEY ? "configured" : "missing"
      }
    });
  } catch (e) {
    console.error("[admin]", e);
    res.status(500).json({ error: "Admin summary failed." });
  }
});

// ================================================================
//  AI ROUTES - Groq
// ================================================================

app.post("/api/generate", async (req, res) => {
  const { subject, difficulty, hours, days, goal, builtIn = [] } = req.body;
  if (!subject || typeof subject !== "string" || subject.length > 100)
    return res.status(400).json({ error: "Subject required." });
  if (!difficulty)
    return res.status(400).json({ error: "Difficulty required." });

  const s  = sanitize(subject);
  const d2 = sanitize(difficulty);
  const g  = sanitize(goal || "").slice(0, 200);

  const userMessage =
    `Create a study plan for "${s}" at ${d2} level.\n` +
    (g ? `Goal: ${g}\n` : "") +
    `Available: ${hours || 2}h/day for ${days || 30} days.\n` +
    (builtIn.length ? `Suggested topics: ${builtIn.slice(0, 15).join(", ")}\n` : "") +
    `Return ONLY valid JSON with no markdown:\n` +
    `{"topics": ["topic1","topic2",...max 12], "tip": "one motivational tip under 30 words"}`;

  try {
    const raw    = await callGroq({
      systemPrompt: "You are an expert curriculum designer. Return ONLY valid JSON, no markdown, no extra text.",
      userMessage
    });
    const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
    if (!Array.isArray(parsed.topics)) throw new Error("Invalid format");
    res.json({ topics: parsed.topics, tip: parsed.tip || "" });
  } catch (e) {
    console.error("[/api/generate]", e.message);
    const fb = builtIn.length ? builtIn : ["Introduction","Core Concepts","Practice","Advanced Topics","Projects","Review"];
    res.json({ topics: fb.slice(0, 12), tip: `Stay consistent to master ${s}!`, fallback: true });
  }
});

app.post("/api/chat", async (req, res) => {
  const { message, history = [], context = "" } = req.body;
  if (!message || typeof message !== "string" || message.length > 1000)
    return res.status(400).json({ error: "Message required." });

  const safeHistory = history.slice(-20).map(m => ({
    role   : m.role === "assistant" ? "assistant" : "user",
    content: sanitize(String(m.content)).slice(0, 500)
  }));

  const systemPrompt =
    "You are an encouraging and knowledgeable AI study coach. " +
    "Help students with their learning journey. " +
    "Be concise (2-4 sentences unless explaining a concept), practical, and motivating. " +
    sanitize(context).slice(0, 300);

  try {
    const reply = await callGroq({
      systemPrompt,
      userMessage: sanitize(message),
      history    : safeHistory
    });
    res.json({ reply });
  } catch (e) {
    console.error("[/api/chat]", e.message);
    res.status(500).json({ error: e.message || "AI service unavailable." });
  }
});

app.get("/api/health", (req, res) => {
  res.json({
    status   : "ok",
    timestamp: new Date().toISOString(),
    ai       : "Groq",
    model    : GROQ_MODEL,
    groqKey  : GROQ_API_KEY ? "configured" : "missing"
  });
});

// Serve frontend
app.get("*", (req, res) => res.sendFile(path.join(__dirname, "index.html")));

// Error handler
app.use((err, req, res, next) => {
  console.error("[Error]", err);
  res.status(500).json({ error: "Server error." });
});

// ================================================================
//  START SERVER
// ================================================================
app.listen(PORT, () => {
  console.log("\n╔══════════════════════════════════════════╗");
  console.log("║       AI STUDY PLANNER — SERVER          ║");
  console.log("╠══════════════════════════════════════════╣");
  console.log(`║  URL    : http://localhost:${PORT}            ║`);
  console.log(`║  AI     : Groq                         ║`);
  console.log(`║  Model  : ${GROQ_MODEL}              ║`);
  console.log(`║  Key    : ${GROQ_API_KEY ? "✓ Configured" : "✗ Missing"}        ║`);
  console.log("╚══════════════════════════════════════════╝\n");
});

module.exports = app;
