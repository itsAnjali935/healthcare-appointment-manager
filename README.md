# 🏥 Healthcare Appointment & Follow-up Manager

A full-stack healthcare appointment management system with AI-powered pre/post-visit summaries, role-based access control, prescription management, and automated notifications.

## Live Application URL

> _To be updated after deployment_

---

## 📋 Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Architecture](#architecture)
- [Getting Started](#getting-started)
- [Environment Variables](#environment-variables)
- [Database Setup](#database-setup)
- [Running the Application](#running-the-application)
- [API Endpoints](#api-endpoints)
- [Demo Credentials](#demo-credentials)
- [Docker Deployment](#docker-deployment)

---

## ✨ Features

### 🧑‍💼 Patient
- Register and login with JWT authentication
- Search doctors by name and specialisation
- View doctor working hours, slot duration, and leave days
- **Book appointments** with hold-and-confirm flow (5-minute countdown)
- Enter symptoms before confirming booking
- View upcoming and past appointments
- Cancel and reschedule appointments
- View AI-generated post-visit summary
- View prescriptions and medication reminders

### 🩺 Doctor
- Login with role-based dashboard
- View upcoming and completed appointments
- View patient symptoms before appointment
- **AI-generated pre-visit summary** with:
  - Urgency level: Low / Medium / High
  - Chief complaint analysis
  - Three suggested questions
- Submit post-visit clinical notes
- Submit prescription with medication details
- Auto-generate AI patient-friendly post-visit summary
- View appointment history

### 🛡️ Admin
- Create, edit, and manage doctor profiles
- Manage medical specialisations
- Set doctor working hours and slot durations
- Manage doctor leave with automatic appointment conflict handling
- System dashboard with statistics

### 🤖 AI Features (Google Gemini)
- Pre-visit summary generation (urgency, complaints, suggested questions)
- Post-visit patient-friendly summary generation
- Asynchronous processing (fire-and-forget, non-blocking)

### ⚙️ System
- JWT authentication with refresh tokens
- Role-based access control (RBAC)
- Advisory-lock-based concurrency for bookings
- Database-level GIST exclusion constraints for double-booking prevention
- Email notifications via Nodemailer
- Background job processing (medication reminders, hold cleanup)
- Comprehensive Zod request validation

---

## 🛠 Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | React 18 + Vite |
| **Backend** | Node.js + Express.js |
| **Database** | PostgreSQL 16 + Prisma ORM |
| **AI** | Google Gemini API (free tier) |
| **Email** | Nodemailer (SMTP) |
| **Auth** | JWT (access + refresh tokens) |
| **Validation** | Zod |
| **Background Jobs** | BullMQ + Redis (optional, falls back to in-process) |
| **Container** | Docker + Docker Compose |

---

## 🏗 Architecture

```
healthcare-appointment-manager/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma      # Database schema (13+ models)
│   │   └── seed.js            # Seed data
│   ├── src/
│   │   ├── config/            # Environment, DB, Logger, Redis
│   │   ├── middleware/        # Auth, RBAC, Validation, Error Handler
│   │   ├── routes/            # API route definitions
│   │   ├── services/          # Business logic
│   │   ├── validators/        # Zod schemas
│   │   ├── utils/             # JWT, slots, helpers
│   │   ├── jobs/              # Background workers
│   │   └── server.js          # Express app entry
│   ├── Dockerfile
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── api/               # Axios client with interceptors
│   │   ├── context/           # Auth context
│   │   ├── components/        # Shared components
│   │   └── pages/             # Role-based pages
│   │       ├── auth/          # Login, Register
│   │       ├── patient/       # Dashboard, Search, Book, Appointments, Prescriptions
│   │       ├── doctor/        # Dashboard, Appointment Detail
│   │       └── admin/         # Dashboard, Doctors, Specialisations, Schedule, Leave
│   ├── Dockerfile
│   └── package.json
├── docker-compose.yml
└── README.md
```

---

## 🚀 Getting Started

### Prerequisites
- Node.js >= 18
- PostgreSQL >= 14
- npm >= 9

### 1. Clone the repository
```bash
git clone <repo-url>
cd "Healthcare Appointment Manager Development"
```

### 2. Backend Setup
```bash
cd backend
cp .env.example .env    # Edit with your credentials
npm install
```

### 3. Frontend Setup
```bash
cd frontend
npm install
```

---

## 🔑 Environment Variables

Create a `.env` file in the `backend/` directory:

```env
NODE_ENV=development
PORT=5000
DATABASE_URL=postgresql://postgres:password@localhost:5432/healthcare_db?schema=public

JWT_ACCESS_SECRET=your-super-secret-jwt-access-key-min-32-chars
JWT_REFRESH_SECRET=your-super-secret-jwt-refresh-key-min-32-chars
JWT_ACCESS_EXPIRY=15m
JWT_REFRESH_EXPIRY=7d

GEMINI_API_KEY=your-google-gemini-api-key

SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
EMAIL_FROM="Healthcare App <noreply@healthcare.com>"

FRONTEND_URL=http://localhost:5173

REDIS_HOST=localhost
REDIS_PORT=6379
```

---

## 🗄 Database Setup

```bash
cd backend

# Create database
npx prisma db push

# Seed with sample data
npx prisma db seed

# View database with Prisma Studio (optional)
npx prisma studio
```

---

## ▶️ Running the Application

### Development Mode

**Terminal 1 — Backend:**
```bash
cd backend
npm run dev
```

**Terminal 2 — Frontend:**
```bash
cd frontend
npm run dev
```

**Terminal 3 — Background Worker (optional):**
```bash
cd backend
npm run worker
```

The frontend runs on `http://localhost:5173` and proxies API requests to `http://localhost:5000`.

---

## 📡 API Endpoints

### Authentication
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Patient registration |
| POST | `/api/auth/login` | User login |
| POST | `/api/auth/refresh` | Refresh access token |

### Appointments
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/appointments` | List appointments (filtered by role) |
| GET | `/api/appointments/:id` | Get appointment details |
| POST | `/api/appointments/hold` | Hold a slot (5 min) |
| POST | `/api/appointments/:id/confirm` | Confirm with symptoms |
| PUT | `/api/appointments/:id/cancel` | Cancel appointment |
| PUT | `/api/appointments/:id/reschedule` | Reschedule appointment |
| PUT | `/api/appointments/:id/complete` | Mark as completed |
| POST | `/api/appointments/:id/visit-notes` | Submit visit notes |
| POST | `/api/appointments/:id/prescriptions` | Add prescription |
| GET | `/api/appointments/:id/ai-summary/:type` | Get AI summary |

### Doctors
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/doctors` | Search/list doctors |
| GET | `/api/doctors/:id` | Get doctor details |
| GET | `/api/doctors/:id/availability` | Get available slots |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/admin/stats` | Dashboard statistics |
| CRUD | `/api/admin/doctors` | Doctor management |
| CRUD | `/api/admin/specialisations` | Specialisation management |
| CRUD | `/api/admin/doctors/:id/working-hours` | Schedule management |
| CRUD | `/api/admin/doctors/:id/leave` | Leave management |

### Prescriptions
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/prescriptions` | Patient's prescriptions |

---

## 🔐 Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@healthcare.com | Admin@123 |
| Doctor | dr.smith@healthcare.com | Doctor@123 |
| Doctor | dr.jones@healthcare.com | Doctor@123 |
| Patient | patient@healthcare.com | Patient@123 |

---

## 🐳 Docker Deployment

```bash
# Start all services
docker-compose up -d

# Run database migration and seed
docker-compose exec backend npx prisma db push
docker-compose exec backend npx prisma db seed

# View logs
docker-compose logs -f
```

Services:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000
- **PostgreSQL**: localhost:5432
- **Redis**: localhost:6379

---

## Developed By 
Anjali Kumari
