# UrbanFix

UrbanFix is a public issue reporting and resolution app. Citizens report and track issues, workers handle assigned tasks, and Admin manages departments, workers, and reports.

## Features

- Citizen, Worker, and Admin accounts with role-based access
- Public issue reports with locations and photos
- Issue tracking, status history, evidence photos, and citizen support
- Gemini-powered category and department recommendations, duplicate suggestions, and worker recommendations
- Admin review when AI is unavailable, uncertain, or no suitable worker is available
- In-app notifications and selective email notifications
- Admin tools for users, departments, assignments, analytics, and email logs

## Technology

- Frontend: React, Vite, React Router
- Backend: Node.js, Express, Mongoose
- Database: MongoDB
- Email: Nodemailer with configurable SMTP
- AI: Gemini API free tier, or optional local Ollama

## Run locally

### Requirements

- Node.js and npm
- MongoDB Community Server running locally

The default database URI is `mongodb://127.0.0.1:27017/Urbanfix2`. MongoDB creates the database when the app first writes data.

### Configure and start the backend

In PowerShell, from the project root:

```powershell
cd server
npm install
```

If `server/.env` does not exist, create it from the template with `Copy-Item .env.example .env`. If it already exists, keep it and add any missing settings. Set a long private `JWT_SECRET` plus private values for `SEED_ADMIN_PASSWORD`, `SEED_WORKER_PASSWORD`, and `SEED_CITIZEN_PASSWORD`. Keep this file out of GitHub.

Seed the Admin, departments, and sample citizens/workers, then start the API:

```powershell
npm run seed:admin
npm run seed:users
npm start
```

The seed scripts skip accounts that already exist. Demo accounts are:

| Role | Name |
| --- | --- |
| Admin | Asha Patel |
| Worker | Ravi Shah |
| Worker | Aarav Mehta |
| Worker | Kiran Patel |
| Worker | Nisha Shah |
| Worker | Dev Mehta |
| Citizen | Mira Patel |
| Citizen | Neel Desai |

Set each account's sign-in email with the `SEED_*_EMAIL` variables in your private `.env`. If you use Gmail plus-addresses for a college demo, each unique alias reaches the base Gmail inbox. Without these variables, the seed scripts use sample `@urbanfix.com` addresses, which are not real inboxes. Use passwords set in your private `.env`.

The demo seed accounts include an active worker for Roads and Infrastructure, Sanitation, Water Supply, Electricity, and Drainage. For AI assignment to work in another department or service area, create an active, available worker under **Admin → Users**, and set relevant skills and service areas. Reports with no suitable available worker go to Admin review.

### Start the frontend

Open another terminal from the project root:

```powershell
cd client
npm install
npm run dev
```

Open the local URL printed by Vite (normally `http://localhost:5173`). The frontend uses `http://localhost:5000/api/v1` by default.

## Optional Gemini AI

UrbanFix can call Gemini without installing Ollama. Create an API key in [Google AI Studio](https://aistudio.google.com/apikey), then set `AI_PROVIDER=gemini` and `GEMINI_API_KEY` in `server/.env`. The configured default model is `gemini-3.5-flash-lite`.

Use a free-tier project and keep billing disabled to avoid paid usage. Free model access and quotas can change; check [Google's API pricing](https://ai.google.dev/gemini-api/docs/pricing). If the API key is missing, the quota is reached, or the request fails, the app sends the case to Admin review. Complaint text and location labels are sent to Gemini for classification and duplicate comparison. Google states free-tier content may be used to improve its products, so avoid entering sensitive personal information in reports.

## Optional email delivery

The app sends email through Nodemailer and an SMTP provider. Configure these in `server/.env`:

```env
SMTP_HOST=
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=
SMTP_PASS=
SMTP_FROM=
SMTP_FROM_NAME=UrbanFix
```

Use a provider that offers a free SMTP plan. Both the sender and recipients must be valid email addresses. The `@urbanfix.com` sample addresses cannot receive email. Email events include registration, complaint submission, assignment/reassignment, resolution, and reopening. Me Too support and routine progress updates stay in the app. Check **Admin → Email Logs** for delivery status.

## GitHub and deployment notes

- The root `.gitignore` excludes `.env` files, dependencies, build output, logs, and local uploads. It allows `.env.example` to be shared; keep its credentials blank or placeholder-only.
- Never commit `server/.env`, API keys, SMTP passwords, JWT secrets, or a MongoDB database dump.
- The local MongoDB database and its registered account emails are not uploaded with this source code. A deployed app needs a remote database and a deliberate data migration if you want to preserve local accounts.
- Before deployment, set `MONGO_URI`, `APP_URL`, and secrets in the hosting provider's private environment settings. Do not use the local MongoDB URI for a public deployment.
- If port 5000 is occupied, stop the old backend process or set `PORT=5001` in `server/.env` and `VITE_API_BASE_URL=http://localhost:5001/api/v1` in `client/.env`.
