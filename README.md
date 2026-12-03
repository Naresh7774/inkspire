# Inkspire

**Where Every Story Finds Its Voice.**

Inkspire is a full-stack editorial publishing and storytelling platform built with a React, Vite, Tailwind CSS, and Tiptap frontend, a Node.js, Express, and Socket.IO backend, and a MySQL 8.0 (`vellum_db`) relational database.

## Architecture Overview

- **Frontend (`frontend/`)**: React 19, Vite, Tailwind CSS, React Router, Tiptap rich-text editor, Axios API client, and Socket.IO real-time client.
- **Backend (`backend/`)**: Node.js, Express REST API (`/api/v1/...`), Socket.IO real-time notifications, JWT authentication, RBAC, Multer image uploads (Cloudinary with local `/uploads` fallback), and scheduled story publishing.
- **Database (`database/`)**: Normalized 20-table MySQL 8.0 schema (`database/schema.sql`) with automated schema initialization (`npm run db:init`) and seed data (`npm run db:seed`).

## Directory Structure

```
Inkspire/
├── backend/
│   ├── src/
│   │   ├── config/          # MySQL pool, environment config, Cloudinary setup
│   │   ├── controllers/     # Request/response handlers
│   │   ├── middleware/      # Auth, RBAC, validation, uploads, error handling
│   │   ├── routes/          # REST API routes (/api/v1/...)
│   │   ├── services/        # Business logic, notifications, search, scheduler
│   │   ├── utils/           # DB init/seed scripts and helpers
│   │   └── validators/      # Request payload validation
│   ├── tests/               # Backend unit tests
│   ├── uploads/             # Local image upload fallback directory
│   ├── .env.example         # Backend environment variable template
│   ├── package.json
│   └── server.js            # HTTP + Socket.IO entrypoint
├── database/
│   └── schema.sql           # Normalized MySQL 8.0 schema (vellum_db)
├── docs/
│   ├── API.md               # REST API reference
│   ├── ARCHITECTURE.md      # System & visual design specification
│   ├── FEATURE_CHECKLIST.md # Implemented platform features
│   └── SETUP.md             # Local setup instructions
├── frontend/
│   ├── public/              # Static assets
│   ├── src/                 # React components, pages, contexts, API client
│   ├── index.html
│   ├── package.json
│   └── vite.config.js       # Dev server & API/WebSocket proxy config
└── .gitignore
```

## Prerequisites

- **Node.js** 20+ and `npm`
- **MySQL Server** 8.0+
- **Optional:** Cloudinary credentials for cloud image uploads (falls back to `backend/uploads/` locally when unset)
- **Optional:** SMTP credentials for password reset emails (logs reset links in development when unset)

## Installation & Environment Setup

1. **Configure backend environment variables**

   Copy `backend/.env.example` to `backend/.env` and set your MySQL connection details and JWT secret:

   ```env
   PORT=5000
   NODE_ENV=development
   CLIENT_URL=http://localhost:5173

   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=root
   DB_PASSWORD=your_mysql_password
   DB_NAME=vellum_db

   JWT_SECRET=replace_with_a_long_random_secret
   JWT_EXPIRES_IN=7d
   ```

2. **Install backend dependencies & initialize MySQL**

   ```bash
   cd backend
   npm install
   npm run db:init
   npm run db:seed
   ```

   Seeded demo accounts use password `Vellum2026!` (for example: `elena@vellum.press`, `marcus@vellum.press`, `claire@vellum.press`, `arjun@vellum.press`).

3. **Install frontend dependencies**

   ```bash
   cd frontend
   npm install
   ```

## Local Development

Start the backend API server (default `http://localhost:5000`):

```bash
cd backend
npm run dev
```

Start the frontend Vite dev server (default `http://localhost:5173`, proxying `/api`, `/uploads`, and `/socket.io` to `http://localhost:5000`):

```bash
cd frontend
npm run dev
```

### Useful Scripts

- **Backend syntax check:** `cd backend && npm run lint`
- **Backend unit tests:** `cd backend && npm test`
- **Frontend production build:** `cd frontend && npm run build`

## Documentation

- [Application Architecture & Design](./docs/ARCHITECTURE.md)
- [REST API Reference](./docs/API.md)
- [Local Setup & Run Guide](./docs/SETUP.md)
- [Feature Checklist](./docs/FEATURE_CHECKLIST.md)
