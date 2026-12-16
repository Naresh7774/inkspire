# Inkspire Setup & Run Guide

## Prerequisites
- Node.js 20+
- MySQL Server 8.0+
- Optional: Cloudinary credentials for cloud image storage (falls back to `backend/uploads/` locally if unset)

## 1. Configure Environment
Copy `backend/.env.example` to `backend/.env` and set your MySQL password and JWT secret:

```env
PORT=5000
CLIENT_URL=http://localhost:5173
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=vellum_db
JWT_SECRET=replace_with_a_long_random_secret
```

## 2. Initialize & Seed MySQL Database
```bash
cd backend
npm install
npm run db:init
npm run db:seed
```

Seeded demo accounts (password: `Vellum2026!`):
- `elena@vellum.press` (`admin`, Patron Annual)
- `marcus@vellum.press` (`user`, Patron Monthly)
- `claire@vellum.press` (`user`, Free)
- `arjun@vellum.press` (`moderator`, Patron)

## 3. Start Backend & Frontend
In terminal 1:
```bash
cd backend
npm run dev
```

In terminal 2:
```bash
cd frontend
npm install
npm run dev
```

Visit `http://localhost:5173`.
