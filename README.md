# FITFORGE

Full-stack fitness web application for home workouts with minimal equipment.

## Features

- Signup / Login with email, phone, password hashing, JWT auth
- Forgot password with OTP verification
- User dashboard: profile, workouts, diet planner, progress tracking, blogs, health calculators
- Preloaded workouts, diets, blogs, and reference content
- Admin moderation: users, workouts, diets, blogs, progress logs
- Responsive UI with dark/light mode

## Tech Stack

- Frontend: HTML, CSS, JavaScript
- Backend: Node.js, Express
- Database: SQLite

## Setup

1. Install dependencies

```bash
npm install
```

2. Start the server

```bash
npm start
```

3. Open `http://localhost:3000`

## Notes

- The SQLite database is created automatically in `data/fitforge.db`
- An initial admin account is seeded:
  - email: `admin@fitforge.com`
  - password: `Admin@123`

## API Endpoints

The server exposes `/api/*` routes for auth, users, workouts, diets, blogs, progress, and health calculators.
