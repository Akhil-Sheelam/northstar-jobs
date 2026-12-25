# Northstar Jobs

A full-stack recruitment and application tracking project built with **Python, Django REST Framework, React and MySQL**.

Job seekers can discover roles, manage profiles and PDF resumes, save jobs, apply and track applications. Employers can publish jobs, review candidates, update application statuses and view hiring summaries.

## Features

- Separate job seeker and employer workflows, with role-specific navigation and protected React routes.
- JWT login, refresh-token rotation and refresh-token blacklisting on logout.
- API permissions and ownership checks for jobs, applications and resume downloads.
- Job search, filtering, sorting and paginated public listings.
- Candidate profiles, education, experience and company profiles.
- PDF resume uploads with extension/header validation and a 10 MB size limit.
- Application-specific resume references, duplicate-application constraints and seven application statuses with history records.
- Employer applicant search, candidate review, status updates and dashboard summaries.
- Password reset by email and optional Twilio Verify backend endpoints.
- A Django management command for deleting withdrawn applications older than 30 days.

## Stack

| Layer | Technologies |
| --- | --- |
| Backend | Python, Django, Django REST Framework, Simple JWT |
| Frontend | React, React Router, Axios, Vite, Lucide icons, CSS |
| Database | MySQL, Django ORM and migrations |
| Testing | Django/DRF API tests, Vitest, React Testing Library, jsdom |

## Project structure

```text
accounts/       Users, profiles, resumes, education, experience and account APIs
jobs/           Jobs, saved jobs, applications, status history and retention command
jobportal/      Django configuration and root routes
frontend/       React application, shared components, styles and frontend tests
templates/      Base template for the older Django-rendered interface
docs/           Application documentation
manage.py       Django management entry point
```

## Run locally

Prerequisites: Python/pip compatible with `requirements.txt`, Node.js/npm, and a running MySQL server. The commands below use PowerShell on Windows.

### Backend

```powershell
git clone https://github.com/Akhil-Sheelam/northstar-jobs.git
cd northstar-jobs
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `.env` with your own `DJANGO_SECRET_KEY`, `MYSQL_DATABASE`, `MYSQL_USER` and `MYSQL_PASSWORD`. Create the named MySQL database first and set `MYSQL_PORT` to your server's actual port; the example currently uses `3307`. Use a dedicated development database.

For local password-reset development, you can set `EMAIL_BACKEND=django.core.mail.backends.console.EmailBackend` to print reset emails to the backend console. Real SMTP and Twilio features require your own provider configuration.

```powershell
.\.venv\Scripts\python.exe manage.py migrate
.\.venv\Scripts\python.exe manage.py runserver
```

The backend runs at `http://127.0.0.1:8000/`, with API routes under `/api/`. The root backend URL serves the older Django template interface.

### Frontend

In a second terminal from the project root:

```powershell
cd frontend
Copy-Item .env.example .env
npm.cmd ci
npm.cmd run dev
```

Open the URL printed by Vite, normally `http://localhost:5173/`. The frontend example points to `http://127.0.0.1:8000/api`. If you change the frontend host/port, update the backend CORS and CSRF origin settings accordingly.

Register one job seeker account and one employer account to explore the two workflows. No personal accounts, uploaded resumes or database records are included in this repository.

## Tests and frontend build

Backend tests use the database backend in your environment. With the default MySQL configuration, the configured user needs permission to create and remove Django's test database.

```powershell
.\.venv\Scripts\python.exe manage.py test accounts jobs
```

Frontend tests and production build:

```powershell
cd frontend
npm.cmd test
npm.cmd run build
```

During the local review on 25 December 2026, **20 backend tests and 13 frontend tests passed**, and the frontend production build succeeded. The reviewed backend test run used isolated SQLite and temporary media storage; it did not verify MySQL integration or live email/SMS delivery. These counts are not a code-coverage percentage or a load-testing result.

## API overview

| Path | Purpose |
| --- | --- |
| `/api/accounts/register/` | Register a job seeker or employer |
| `/api/accounts/login/` | Obtain JWT tokens |
| `/api/accounts/token/refresh/` | Refresh an access token |
| `/api/accounts/me/` | Read/update the current user |
| `/api/accounts/seeker-profile/` | Candidate profile |
| `/api/accounts/company-profile/` | Employer company profile |
| `/api/accounts/resumes/` | Resume management and permission-checked downloads |
| `/api/accounts/education/` | Candidate education records |
| `/api/accounts/experience/` | Candidate experience records |
| `/api/jobs/` | Job discovery and employer job management |
| `/api/applications/` | Applications, employer status updates and candidate withdrawal |
| `/api/saved-jobs/` | Candidate saved jobs |
| `/api/application-history/` | Application status history |
| `/api/employer/dashboard/` | Employer dashboard statistics |

## Application retention

```powershell
.\.venv\Scripts\python.exe manage.py cleanup_withdrawn_applications
```

This command deletes withdrawn applications older than 30 days and their related history. Automatic execution requires a host scheduler. See [retention documentation](docs/withdrawn-application-retention.md).

## Development status

This is a portfolio/development application. Homepage opportunity counts and company names are demonstration copy rather than verified usage statistics. Some management screens still consume only the first API page. The older Django routes, application-state transitions and resume media delivery need further hardening before an internet-facing deployment. Twilio verification currently has backend endpoints without a profile UI.

Environment values, local database files, uploaded media, dependencies, build output, logs and personal career documents are excluded through `.gitignore`. Supply your own environment configuration when running the project.
