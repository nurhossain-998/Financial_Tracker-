# Finova Personal Financial Tracker

A production-oriented personal finance dashboard built with Next.js App Router, vanilla JavaScript, PostgreSQL, Prisma, Chart.js, bcrypt, and secure session cookies.

## Requirements

- Node.js 20 or newer
- PostgreSQL 14 or newer
- npm

## Local setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Copy the environment template:
   ```bash
   copy .env.example .env
   ```

3. Set `DATABASE_URL` to a PostgreSQL database and set a strong random `AUTH_SECRET`.

4. Generate Prisma Client and migrate:
   ```bash
   npm run db:generate
   npm run db:migrate
   npm run db:seed
   ```

5. Start the application:
   ```bash
   npm run dev
   ```

Open `http://localhost:3000`.

The seed creates `demo@finance.local` with password `Demo123!`.

## Production

```bash
npm run db:generate
npm run db:deploy
npm run build
npm start
```

Set `NODE_ENV=production`, PostgreSQL `DATABASE_URL`, and a unique `AUTH_SECRET` in the deployment environment.

## API overview

- `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
- `GET|POST /api/transactions`
- `GET|PUT|DELETE /api/transactions/:id`
- `GET|POST /api/budgets`
- `PUT|DELETE /api/budgets/:id`
- `GET|POST /api/savings`
- `PUT|DELETE /api/savings/:id`
- `GET|POST /api/categories`
- `GET|PUT /api/settings`
- `GET /api/dashboard`
- `GET /api/reports/monthly?month=YYYY-MM`
- `GET /api/reports/yearly?year=YYYY`
