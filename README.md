# 🧠 AI Study Planner
### Intelligent Study Schedule Generator — College Project

---

## 📌 Project Overview

**AI Study Planner** is a full-stack web application that helps students create customised study schedules, track progress, and achieve learning goals. The application uses AI (Groq AI) to dynamically generate personalised study plans based on subject, difficulty, available time, and goals.

---

## 🚀 Features

| Feature | Description |
|---|---|
| **Smart Plan Generation** | AI creates personalised study plans with topic lists and motivational tips |
| **6+ Built-in Subjects** | DSA, Python, Web Dev, Machine Learning, JavaScript, React |
| **Custom Subjects** | Define your own learning path with custom topics |
| **Visual Analytics** | Weekly study bar chart and per-subject progress tracking |
| **Study Timer** | Built-in timer to track and log study sessions |
| **AI Coach Chat** | Real-time conversational AI coach powered by Groq |
| **Progress Tracking** | Checkbox-based topic completion with persistent storage |
| **Responsive Design** | Works on desktop, tablet and mobile |

---

## 🛠️ Tech Stack

### Frontend
- **HTML5** — Semantic markup, single-page application shell
- **CSS3** — Custom properties, grid, flexbox, animations, responsive design
- **Vanilla JavaScript (ES6+)** — Client-side routing, state management, DOM rendering

### Backend
- **Node.js** — JavaScript runtime
- **Express.js** — Web server and REST API framework
- **Groq API** — AI plan generation and chat

### Storage
- **localStorage** — Client-side persistence (no database required for demo)

---

## 📁 Project Structure

```
ai-study-planner/
│
├── index.html      ← Main HTML file (app shell, modal)
├── style.css       ← All styles (layout, components, responsive)
├── app.js          ← Frontend JavaScript (routing, rendering, API calls)
├── server.js       ← Node.js + Express backend
├── package.json    ← Project metadata and dependencies
└── README.md       ← This file
```

---

## ⚙️ How to Run

### Option A — Open directly in browser (No backend)
1. Download all files into one folder
2. Open `index.html` in Chrome / Firefox / Edge
3. All features work (AI features require Node.js backend for AI features)

---

### Option B — Run with Node.js backend

**Step 1: Install Node.js**
Download from https://nodejs.org (v16 or higher)

**Step 2: Install dependencies**
```bash
cd ai-study-planner
npm install
```

**Step 3: Set your Groq API key**
```bash
# Windows
set GROQ_API_KEY=your_api_key_here

# Mac / Linux
export GROQ_API_KEY=your_api_key_here
```

**Step 4: Start the server**
```bash
npm start
```

**Step 5: Open in browser**
```
http://localhost:3000
```

---

## 🔌 API Endpoints

| Method | Route | Description |
|---|---|---|
| `GET` | `/` | Serves the frontend application |
| `GET` | `/api/health` | Health check — returns server status |
| `POST` | `/api/generate` | Generate AI study plan |
| `POST` | `/api/chat` | AI coach chat message |

### POST /api/generate
```json
Request:
{
  "subject": "Python",
  "difficulty": "Beginner",
  "hours": 2,
  "days": 30,
  "goal": "Build data science projects"
}

Response:
{
  "topics": ["Variables & Data Types", "Functions", ...],
  "tip": "Consistency beats intensity — 2 hours daily will get you there!"
}
```

### POST /api/chat
```json
Request:
{
  "message": "How do I stay motivated while studying?",
  "history": [],
  "context": "User is studying Python"
}

Response:
{
  "reply": "Break your sessions into 25-minute Pomodoro blocks with 5-minute breaks..."
}
```

---

## 📸 Pages

1. **Dashboard** — Stats overview, active plans with progress bars, today's focus topics
2. **Subjects** — 6 built-in subjects + custom subject creator
3. **Study Plan** — Full topic checklist with completion tracking
4. **Analytics** — Weekly study bar chart, per-subject progress visualization
5. **Study Timer** — Live timer with subject tagging and session log
6. **AI Coach** — Conversational AI study assistant

---

## 👨‍💻 How It Was Built

- Frontend uses a custom single-page application (SPA) router — no frameworks
- State is managed in a plain JavaScript object and persisted to `localStorage`
- The backend is a lightweight Express server with two POST routes
- AI generation uses a structured JSON prompt to Groq, with fallback to built-in curricula
- All CSS uses custom properties (variables) for a consistent design system

---

## 📚 College Project Details

- **Project Name**: AI Study Planner
- **Subject**: Web Development / Full Stack Development
- **Tech Used**: HTML, CSS, JavaScript, Node.js, Express.js, Groq API
- **Purpose**: Demonstrate end-to-end web application development with AI integration
