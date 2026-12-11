# Online Examination System

A complete **Online Examination System** available as both a **Web Application** (Node.js + Neon Postgres + Vercel) and a **Java 17 Swing Desktop Application** (FlatLaf + Maven + JDBC + SQLite), sharing the same Navy/White/Light-Blue theme, USN authentication, and examination workflows.

## Tech Stack
- **Web Backend & Hosting:** Node.js (`server.js` locally on `http://localhost:8080`, `api/[...path].js` on Vercel), Neon Postgres (`@neondatabase/serverless`) in production with automatic SQLite fallback locally
- **Web Frontend:** Vanilla HTML/CSS/JS (`public/index.html`, `public/styles.css`, `public/app.js`)
- **Desktop Edition:** Java 17, Java Swing + FlatLaf, JDBC (`PreparedStatement`), SQLite (`data/online_exam.db`)
- **Security:** Salted `PBKDF2WithHmacSHA256` (`65536` iterations) password hashing, signed `HttpOnly` HMAC-SHA256 session cookies, and authorized Administrator Gmail allowlist

## Seeded Exam Bank (9 Exams, 25 Questions Each = 225 MCQs)
- **Published (8):** Core Java & OOP Fundamentals (Single Attempt), SQL & Relational Database Design, Data Structures & Algorithms, Operating Systems & Concurrency, Computer Networks & Security, Web Development & REST APIs, Python Programming & Data Science, Cloud Computing & DevOps Fundamentals
- **Draft (1):** Software Engineering & Testing (admin demonstration)

## Default Demo Credentials
| Role | Identifier / USN | Email | Password |
|---|---|---|---|
| **Administrator** | `meghan_admin` | `meghan.dc19@gmail.com` | *(preset admin password)* |
| **Administrator** | `trishul_admin` | `trishulbyneravana123@gmail.com` | *(preset admin password)* |
| **Administrator** | `adithya_admin` | `adithyapy23@gmail.com` | *(preset admin password)* |
| **Student 1** | `alice` / `1MS22CS001` | `alice@student.edu` | `student123` |
| **Student 2** | `bob` / `1MS22CS002` | `bob@student.edu` | `student123` |

## Running the Web App Locally (`http://localhost:8080`)
```bash
npm install
npm run dev
```
*(Or `node server.js` directly — opens at **http://localhost:8080**. Uses `DATABASE_URL` from `.env.local` if present, otherwise SQLite at `data/online_exam.db`.)*

## Running the Java Desktop App
```bash
mvn test
mvn exec:java
```
Or build and run the shaded executable JAR:
```bash
mvn package
java -jar target/online-examination-system-1.0.0.jar
```

## Deploying to Vercel
1. Link & provision Neon Postgres (`vercel integration add neon`) and set `SESSION_SECRET`.
2. Deploy production:
   ```bash
   vercel --prod
   ```
3. *(Optional)* To enable **Continue with Google**, set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET` in Vercel Environment Variables (and `.env.local` for local testing) with redirect URI `/api/auth/google/callback`.
