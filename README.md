# ReachInbox Full-Stack Email Scheduler

A production-grade full-stack email scheduling application built with **Node.js, TypeScript, Express, PostgreSQL, Prisma, Redis, BullMQ, Elasticsearch, Google OAuth 2.0, Slack OAuth, and React (Vite + Tailwind CSS)**.

---

## 🏗️ Architecture Overview

```
                          ┌───────────────────────────┐
                          │   React + Vite Frontend   │
                          │   (Tailwind CSS, Axios)   │
                          └─────────────┬─────────────┘
                                        │ HTTP / REST
                                        ▼
                          ┌───────────────────────────┐
                          │   Express TypeScript API  │
                          │  Passport.js, Middleware │
                          └──────┬──────┬──────┬──────┘
                                 │      │      │
            ┌────────────────────┘      │      └────────────────────┐
            ▼                           ▼                           ▼
  ┌──────────────────┐        ┌──────────────────┐        ┌──────────────────┐
  │ PostgreSQL +     │        │  Redis + BullMQ  │        │  Elasticsearch   │
  │ Prisma ORM       │        │  Delayed Jobs    │        │  Full-Text Search│
  └──────────────────┘        └────────┬─────────┘        └──────────────────┘
                                       │
                                       ▼
                              ┌──────────────────┐
                              │  BullMQ Worker   │
                              │ (Atomic Claim +  │
                              │  Rate Limiting)  │
                              └────────┬─────────┘
                                       │
                         ┌─────────────┴─────────────┐
                         ▼                           ▼
              ┌────────────────────┐      ┌────────────────────┐
              │ Ethereal SMTP      │      │ Slack API          │
              │ Nodemailer         │      │ Rate Limit Alert   │
              └────────────────────┘      └────────────────────┘
```

---

## ✨ Features & Requirement Mapping

| Feature | Implementation Details |
|---|---|
| **No Cron Jobs** | Pure BullMQ delayed jobs backed by Redis (`appendonly yes`). |
| **Real Google OAuth** | Passport.js Google Strategy (`passport-google-oauth20`) with HTTP-only Redis sessions. |
| **Real Slack OAuth** | Web API integration (`@slack/web-api`) with token persistence and rate limit notifications. |
| **Idempotency** | Atomic PostgreSQL claim via `UPDATE emails SET status='processing' WHERE id=? AND status='scheduled'`. |
| **Restart Persistence** | BullMQ delayed jobs persist in Redis across server shutdowns/restarts without re-creation. |
| **Configurable Concurrency**| Driven by `WORKER_CONCURRENCY=5` env variable. |
| **Minimum Send Delay** | Distributed-safe Redis lock via `SET email-min-delay-lock 1 PX 2000 NX`. |
| **Hourly Rate Limiting** | Redis atomic counter with Lua script (`email-rate:{senderId}:{YYYY-MM-DD-HH}`). Over-limit jobs are delayed to the next hour and Slack notified. |
| **Elasticsearch** | Email document indexing on creation/status update, fast multi-field search filtered by `userId`. |
| **Bull Board** | Embedded queue monitoring dashboard exposed at `/admin/queues`. |
| **CSV / TXT Import** | Client-side recipient parsing with regex validation & email count summary. |

---

## 🚀 Getting Started

### 1. Prerequisites

- Node.js >= 18
- Docker & Docker Compose
- Google Cloud OAuth Credentials (Client ID & Secret)
- Slack App OAuth Credentials (optional for Slack alerts)

### 2. Infrastructure Setup (Docker)

Start PostgreSQL, Redis, and Elasticsearch:

```bash
docker compose up -d
```

Verify health:

```bash
docker compose ps
```

### 3. Backend Setup

```bash
cd backend
npm install
cp .env.example .env
```

Edit `.env` to configure your credentials (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, etc.).

Run Prisma migrations:

```bash
npx prisma migrate dev --name init
```

Start the backend in dev mode (runs Express, BullMQ Worker, and Bull Board):

```bash
npm run dev
```

The backend starts at `http://localhost:5000`.  
Bull Board queue monitor is available at `http://localhost:5000/admin/queues`.

### 4. Frontend Setup

In a new terminal:

```bash
cd frontend
npm install
cp .env.example .env
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## 🔒 Idempotency & Concurrency

### How Idempotency Works

1. Every scheduled recipient gets a **unique PostgreSQL record** and a **deterministic BullMQ job ID** (`email-{emailId}`).
2. Before sending, the worker performs an **atomic conditional update**:
   ```sql
   UPDATE emails 
   SET status = 'processing', attempts = attempts + 1 
   WHERE id = $1 AND status = 'scheduled';
   ```
3. Only the single worker that receives `count === 1` is authorized to dispatch the SMTP email.
4. If a duplicate job execution occurs, `updateMany` returns `count === 0` and the worker immediately bails out.
5. After SMTP confirmation, status moves from `processing` to `sent` with `sentAt`.

### How Hourly Rate Limiting Works

- Rate limit key format: `email-rate:{senderId}:{YYYY-MM-DD-HH}`
- Evaluated atomically via Redis Lua script:
  - If `current_count <= MAX_EMAILS_PER_HOUR`: job proceeds.
  - If `current_count > MAX_EMAILS_PER_HOUR`: job is rescheduled via `job.moveToDelayed(msUntilNextHour)` and status remains `scheduled`. Slack alert is sent asynchronously.

---

## 🧪 Running Tests

```bash
cd backend
npm test
```

Tests cover:
- Atomic DB claim & idempotency guards
- Rate limit rescheduling
- Authentication middleware
- Email validation & job ID determinism

---

## 📊 Load Behavior (1,000 Emails Scenario)

When 1,000 emails are scheduled for the same start time:
- 1,000 individual database records & 1,000 BullMQ delayed jobs are created.
- Worker concurrency (`WORKER_CONCURRENCY=5`) processes up to 5 jobs simultaneously.
- Minimum send delay (`MIN_SEND_DELAY_MS=2000`) guarantees at least 2 seconds between sends.
- Hourly rate limit (`MAX_EMAILS_PER_HOUR_PER_SENDER=200`) allows 200 sends per hour. The remaining 800 jobs are automatically rescheduled for subsequent hour windows.
