# VidyaCore — Multi-Purpose Academic Dashboard

A complete multi-role dashboard built with **React + Vite + TypeScript + Tailwind CSS + Recharts** and a full production-ready **Supabase PostgreSQL schema (`supabase/schema.sql`)**.

## Roles & Features

- **Admin**: Monitor teachers, students, parents, batches, homework & doubts; receive and review **new sign-up requests** from the Sign Up page; approve applicants and **issue login email & password credentials**; reset passwords; manage master timetable & timing change requests; broadcast announcements; view Credentials Vault & Audit Log.
- **Teacher**: View assigned batches & student rosters; **assign homework strictly to students of their batches**; **correct & grade submissions** with marks (auto letter-grade), corrections & feedback; schedule or answer doubt-solving sessions; manage class timings & mark daily attendance; post batch notices and reply to parents.
- **Student**: **Manage class timings** (reminders, reschedule requests, personal study planner slots); **ask doubts & join scheduled doubt-solving sessions** (rate teacher answers); **view & submit homework** and inspect teacher corrections, scores & feedback; track attendance, performance charts & announcements.
- **Parent**: Switch between linked child accounts; monitor child's attendance, weekly timetable, homework & teacher feedback, doubt sessions, and subject-wise score chart; message teachers/admin directly and read parent announcements.

## Sample Login Credentials

| Role | Email | Password |
| :--- | :--- | :--- |
| **Admin** | `admin@vidyacore.edu` | `Admin@123` |
| **Teacher (Math)** | `arjun.sharma@vidyacore.edu` | `Teacher@123` |
| **Teacher (Physics)** | `priya.menon@vidyacore.edu` | `Teacher@123` |
| **Teacher (Chemistry)** | `rohan.desai@vidyacore.edu` | `Teacher@123` |
| **Student (JEE-2026-A)** | `aarav.kumar@vidyacore.edu` | `Student@123` |
| **Student (JEE-2026-A)** | `diya.patel@vidyacore.edu` | `Student@123` |
| **Student (CLASS-12-SCI)** | `kabir.verma@vidyacore.edu` | `Student@123` |
| **Parent (of Aarav)** | `rajesh.kumar@vidyacore.edu` | `Parent@123` |
| **Parent (of Diya)** | `sneha.patel@vidyacore.edu` | `Parent@123` |

## Running Locally

```bash
npm install
npm run dev
```

By default, VidyaCore runs in **Local Demo Mode** backed by `localStorage` so every feature works immediately with zero setup (including approving pending sign-ups and immediately logging in with the issued credentials!).

## Supabase Setup

1. Create a Supabase project and open the **SQL Editor**.
2. Paste and run the full contents of [`supabase/schema.sql`](./supabase/schema.sql).
3. Copy `.env.example` to `.env` and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` when connecting to your live backend.

## Deploying to Vercel

This project is pre-configured for zero-error deployment on Vercel (`vercel.json`, `.gitignore`, `.nvmrc`, chunk splitting, SPA fallback rewrites, and `@vercel/analytics`).

1. Push your repo to GitHub/GitLab/Bitbucket (do **not** commit `node_modules/` or `dist/` — `.gitignore` now excludes them).
2. Import the repository in **Vercel** — it will auto-detect **Vite**:
   - **Install Command**: `npm ci`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Node.js Version**: `22.x` (pinned via `.nvmrc` and `package.json`)
3. *(Optional, for live Supabase)* In **Project Settings → Environment Variables**, add:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
4. Click **Deploy**. Leave the env vars blank if you want to deploy in interactive Local Demo Mode first.
