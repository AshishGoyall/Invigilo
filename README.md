# ExaSecure — Modern MERN Examination & Proctoring Platform

ExaSecure has been transformed from its legacy desktop architecture (JavaFX + Core Java + MySQL) into a modern, production-grade **MERN (MongoDB, Express.js, React, Node.js)** full-stack examination and security platform.

---

## 🚀 Key Improvements & Preserved Features

| Feature Area | Legacy (JavaFX / Desktop) | Modern MERN Stack (Web) |
| :--- | :--- | :--- |
| **User Interface** | JavaFX FXML, Desktop Windows, Local OS JRE | **React (Vite) + Tailwind CSS**: Responsive, zero installation for students, sleek dark cybersecurity theme. |
| **Proctoring Anti-Cheat** | Native OS Window Hooks + Robot Screenshots | **Webcam PiP + Focus-Loss Engine**: Fullscreen lock, Tab-switch detection (`visibilitychange`), Window blur detection (`blur`), 3-Strike policy, and instant camera/screen snapshot evidence. |
| **Exam Engine** | Java Thread Timer, Local State | **Server-Synchronized Countdown Timer**: Real-time optimistic autosave on every selection, instant crash/refresh recovery ("Resume Exam"). |
| **Grading & Scoring** | Server-Authoritative Java DAO | **Server-Authoritative Express API**: Automated grading for both Single-choice and Multiple-choice questions, preventing answer exposure to the browser. |
| **Admin Management** | JavaFX AdminApp with TabPanes | **Comprehensive Admin Portal**: User CRUD & search, Exam authoring with versioning/revisions, Question Bank, Attempt history with question-by-question breakdown, Exam statistics, CSV export, and Proctor Evidence photo viewer. |

---

## 🛠️ Project Structure

```
AccessMap/
├── server/                          # Node.js + Express + Mongoose Backend
│   ├── src/
│   │   ├── config/                  # Database connection (MongoDB)
│   │   ├── models/                  # User, Exam, Question, ExamAttempt, ProctorEvent
│   │   ├── middleware/              # JWT Auth & Role guards (Admin / Student)
│   │   ├── controllers/             # AuthController, StudentController, AdminController
│   │   ├── routes/                  # /api/v1/auth, /api/v1/student, /api/v1/admin
│   │   ├── utils/                   # Grading rules & calculation
│   │   ├── seed.js                  # Initial database seeder
│   │   └── server.js                # Express app entry point (Port 5000)
│   └── package.json
│
├── client/                          # React + Vite + Tailwind CSS Frontend
│   ├── src/
│   │   ├── api/                     # Axios instance with JWT interceptors
│   │   ├── context/                 # AuthContext (login, logout, user profile)
│   │   ├── components/              # Navbar, Modal, ProctorPip (Webcam live preview)
│   │   ├── pages/
│   │   │   ├── auth/Login.jsx       # Cyber-themed Login with 1-click Demo buttons
│   │   │   ├── student/
│   │   │   │   ├── StudentDashboard.jsx # Available exams & Graded history
│   │   │   │   └── ExamPlayer.jsx   # Timer, Palette, Autosave, 3-strike proctor
│   │   │   └── admin/
│   │   │       ├── AdminDashboard.jsx # Metrics & Tab container
│   │   │       ├── UsersTab.jsx     # User management & Search
│   │   │       ├── ExamsTab.jsx     # Exam authoring & Revisions
│   │   │       ├── QuestionBankTab.jsx # Question builder (Single / Multi)
│   │   │       ├── AttemptsTab.jsx  # Student submissions, Detailed answers, CSV export
│   │   │       ├── StatsTab.jsx     # Exam performance & Question difficulty
│   │   │       └── ProctorTab.jsx   # Proctor incident log & Screenshot/Camera viewer
│   │   ├── App.jsx                  # Protected routes & Navigation
│   │   └── main.jsx
│   └── package.json
│
├── start.bat                        # Windows 1-click start script
├── seed.bat                         # Database population script
└── package.json
```

---

## ⚡ Quick Start

### 1. Prerequisites
* **Node.js** (v18 or higher)
* **MongoDB** (Local instance at `mongodb://127.0.0.1:27017` or a MongoDB Atlas cloud URI in `server/.env`)

### 2. Seed the Database
Run the seeder to populate sample users, exams, and questions:
```powershell
cd server
npm run seed
```
*(Or double click `seed.bat` on Windows)*

### 3. Start the Platform
You can double-click `start.bat` on Windows, or run in two separate terminals:

**Terminal 1 (Backend Server):**
```powershell
cd server
npm run dev
```
*Server runs on: `http://localhost:5000`*

**Terminal 2 (Frontend Client):**
```powershell
cd client
npm run dev
```
*Web application opens at: `http://localhost:5173`*

---

## 🔑 Demo Accounts

Use the **One-Click Quick Fill** buttons on the login page or enter manually:

| Role | Username | Password | Access Capabilities |
| :--- | :--- | :--- | :--- |
| **Admin** | `admin` | `admin123` | Full access to users, exams, question bank, grading review, statistics, and proctoring evidence |
| **Student 1** | `student1` | `student123` | Take exams, view history, experience webcam proctoring & 3-strike focus-loss policy |
| **Student 2** | `student2` | `student123` | Additional student account for multi-user simulation |

---

## 🛡️ Proctoring & Anti-Cheat Specifications

1. **Focus Loss & Tab-Switch Detection**:
   * Uses HTML5 `document.visibilityState` and `window.onblur`.
   * Strikes are recorded if the student changes tabs, minimizes the browser, or opens another application.
2. **Locked Fullscreen Mode**:
   * Prompts the student to enter fullscreen upon test entry.
   * Exiting fullscreen automatically logs a violation strike.
3. **The 3-Strike Policy**:
   * **Strikes 1 & 2**: Immediate alert modal warning the candidate.
   * **Strike 3**: The exam automatically terminates, locks, grades the current answers, and flags the submission (`FLAGGED`).
4. **Live Webcam Picture-in-Picture & Snapshot Evidence**:
   * A pinned live video tile in the corner shows active recording status.
   * On every violation, a snapshot frame is captured from the camera canvas and sent to the server.
   * The administrator can inspect these snapshots in the **Proctoring & Evidence** tab.
5. **Autosave & Resume**:
   * Every click saves immediately in the background (`/student/attempts/:id/answers`).
   * If the student refreshes or reconnects, their remaining time and saved options are restored seamlessly.
