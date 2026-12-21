# Project documentation

This document describes **CheckIn**: purpose, architecture, installation, operation, development and troubleshooting. It is self-contained, you can read it without opening any other file of the repository.

> **Audience:** developers, operators and contributors  
> **Project version:** `3.0.0`  
> **Last updated:** 2026-11-27

## Contents

1. [Overview](#overview)
2. [How this documentation is organised](#how-this-documentation-is-organised)
3. [Quick start](#quick-start)
4. [Tutorial: your first check-in](#tutorial-your-first-check-in)
5. [How-to guides](#how-to-guides)
6. [Architecture](#architecture)
7. [Configuration](#configuration)
8. [Operation](#operation)
9. [API reference](#api-reference)
10. [Reference: data model, rules and commands](#reference-data-model-rules-and-commands)
11. [Explanation: design decisions](#explanation-design-decisions)
12. [Development](#development)
13. [Troubleshooting](#troubleshooting)
14. [Security](#security)
15. [Further reading](#further-reading)

## Overview

CheckIn is a web application that records where employees work each day and shows the result as charts. It consists of an ASP.NET Core Web API with a SQL Server database and a React single-page frontend.

- **What it does:** Employees record once per day whether they are in the **Office**, in **Home Office** or **Absent** (German: *Abwesend*). Admins see attendance as KPI cards, a Monday-to-Friday team grid, trend, weekday, department and year charts, and rankings. They can filter by period, department and employee, add or correct check-ins afterwards and export filtered records as CSV or PDF.
- **Who it is for:** teams that want a light attendance overview for hybrid work, and developers who want a complete, tested full-stack example (authentication with refresh tokens, roles, charts, i18n, CI, end-to-end and accessibility tests).
- **Which problems it solves:** it replaces spreadsheets and chat messages for "who is in the office on which day", gives a quota against a 60 % office target and keeps the data per employee private.
- **What it does not do:**
  - It is a **fictional demo project**. All people, departments, company details and check-in data are made-up seed data.
  - It is **not production-ready** as it is: demo accounts have well-known passwords, there is no way to create the first admin outside the development seed, the API address and CORS origins are fixed to `localhost`, and no e-mail service is configured.
  - It does not delete data automatically (the retention periods in the privacy policy are examples), has no time-clock or shift planning, and does not track locations. People choose their status themselves.
  - Demo data and all year filters are limited to the year **2026**.

The user interface is German by default and can be switched to English with the `DE | EN` switch.

## How this documentation is organised

The documentation follows the [Diátaxis model](https://diataxis.fr/) and keeps four kinds of text apart. In this single file each kind is a section, so tutorials, task guides, facts and background do not get mixed up.

| Type | Purpose | Typical question | Where |
|---|---|---|---|
| Tutorial | Learn by doing a guided example | "How do I learn the project from scratch?" | [Tutorial: your first check-in](#tutorial-your-first-check-in) |
| How-to guide | Reach one concrete goal | "How do I export attendance as CSV?" | [How-to guides](#how-to-guides) |
| Reference | Look up precise facts | "Which parameters does this endpoint take?" | [Configuration](#configuration), [API reference](#api-reference), [Reference](#reference-data-model-rules-and-commands) |
| Explanation | Understand connections and design | "Why is the access token kept in memory?" | [Explanation](#explanation-design-decisions), [Architecture](#architecture) |

Tutorials and how-to guides are about actions, reference and explanation are about knowledge. Quick start, operation, development, troubleshooting and security are task-oriented sections and work like short how-to guides.

Other files in the repository go deeper in places: `README.md` (short project page), `tests.md` (German test overview with results), `docs/testing.md` (testing guide), `docs/architecture.md`, `docs/api.md`, `docs/dashboard.md` and `docs/privacy.md`. This document does not depend on them.

## Quick start

### Prerequisites

- Operating system: Windows (the project is developed and tested on Windows 11), Linux or macOS if you replace LocalDB by another SQL Server instance
- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js](https://nodejs.org/) 20.19 or newer to run the app (Vite 7), 22.12 or newer to run the frontend tests (Vitest 5)
- SQL Server LocalDB (included with Visual Studio) or another SQL Server instance
- The EF Core command line tool: `dotnet tool install --global dotnet-ef`
- A trusted HTTPS development certificate: `dotnet dev-certs https --trust`

### Installation

```bash
git clone https://github.com/TranceMeli/CheckIn.git
cd CheckIn
cd frontend
npm install
cd ..
```

Create the file `backend/appsettings.Development.json`. It is git-ignored and holds your connection string and the JWT settings (see [Configuration](#configuration)):

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=(localdb)\\MSSQLLocalDB;Database=CheckInDev;Trusted_Connection=True;TrustServerCertificate=True"
  },
  "Jwt": {
    "Key": "replace-with-a-random-key-of-at-least-32-characters",
    "Issuer": "CheckInAPI",
    "Audience": "CheckInUsers",
    "ExpiresInMinutes": 15
  }
}
```

Create the database schema:

```bash
cd backend
dotnet ef database update
```

### First run

Start the API in one terminal (it seeds the demo data on start, in `Development` only):

```bash
cd backend
dotnet run --launch-profile https
```

Start the frontend in a second terminal:

```bash
cd frontend
npm run dev
```

### Expected result

The API terminal ends with lines like these:

```text
Now listening on: https://localhost:7005
Now listening on: http://localhost:5189
Application started. Press Ctrl+C to shut down.
```

The frontend terminal prints the address of the app:

```text
VITE v7.x  ready in 700 ms
  ➜  Local:   http://localhost:5173/
```

Open that address and sign in with a demo account: `admin@checkin.de` (Admin) or `l.mueller@checkin.de` (Employee). The passwords are not part of the repository, see [Demo passwords](#demo-passwords).

Swagger UI is available at `https://localhost:7005/swagger` while the API runs in `Development`. If Vite starts on a different port than 5173, 5174 or 5176, the API rejects its requests, see [Troubleshooting](#troubleshooting).

## Tutorial: your first check-in

This tutorial takes about ten minutes. You will sign in as an employee, check in, switch to the admin role and see your check-in in the evaluation. It assumes the quick start is done and both servers run.

![Sign-in page](docs/screenshots/login.png)

**1. Sign in as an employee.** Open the app address from the quick start. Enter `l.mueller@checkin.de` and the employee password (see [Demo passwords](#demo-passwords)) and press **Einloggen** (Sign in). You land on **Meine Statistik** (My statistics): four KPI cards, a trend chart over 2026, a target meter, a donut, a weekday chart and a year heatmap. All of it shows only your own data.

**2. Open the check-in page.** Choose **Check-in** in the top navigation (on a phone it is in the tab bar at the bottom). Three cards appear: **Home Office**, **Office** and **Abwesend** (Absent).

![Check-in page](docs/screenshots/mitarbeiter-checkin.png)

**3. Check in or read the lock.** The seed data fills every weekday of 2026, so on a weekday you have already checked in. The page then says "Du hast heute bereits eingecheckt." (You have already checked in today.), preselects today's status and locks the other cards. That is intended: one check-in per day, a second attempt never changes the first. On a weekend, choose a card and press **Einchecken** (Check in). A toast confirms the check-in.

**4. Switch the language.** Press **EN** in the header. Every text, the dates and the charts change to English. Press **DE** to go back. The choice is remembered in your browser.

**5. Sign out and sign in as admin.** Open the user menu (round icon in the header) and choose **Abmelden** (Sign out). Sign in as `admin@checkin.de` with the admin password. The navigation now shows **Auswertungen** (Dashboard), **Verwalten** (Manage) and **Export**.

![Admin dashboard](docs/screenshots/admin-dashboard-top.png)

**6. Explore the dashboard.** Change the period (**Woche**, **Monat**, **Quartal**, **Jahr**), pick a department and an employee, and watch the KPI cards and charts follow. **Zurücksetzen** (Reset) restores the defaults.

**7. Correct a check-in.** Open **Verwalten**. Choose *Lukas Müller*, a past date in 2026 and a status. If an entry exists, the page names it and the button reads **Eintrag ändern** (Change entry), otherwise **Nachtragen** (Add). Press it and check the list of the month on the right.

You have now seen the complete loop: an employee records a status, an admin analyses and corrects it. The next sections explain how to do individual tasks and how the pieces fit together.

## How-to guides

### Add or correct a check-in as admin

1. Sign in as admin and open **Verwalten**.
2. Select the employee (admins are not listed), the date (today or earlier, in 2026) and the status.
3. If the page shows "Für <date> gibt es schon einen Eintrag: <status>", press **Eintrag ändern** to overwrite it. Otherwise press **Nachtragen**.

Employees who have not checked in yet today are listed under **Heute noch nicht eingecheckt**. A click on a name preselects that person for today. Future dates are rejected (`400`).

### Export attendance as CSV or PDF

1. Open **Export**.
2. Choose month, year and optionally a department.
3. Press **CSV herunterladen** (Download CSV) or **PDF herunterladen** (Download PDF).

The CSV uses a semicolon as separator and a byte order mark, so Excel opens it with the right encoding. Columns: date, first name, last name, status, department. The files are created in the browser from the data of `GET /api/User/export`.

### Switch or add a language

Users switch the language with `DE | EN` in the header or on the sign-in and legal pages. To change or add texts:

1. Add the key to `frontend/src/i18n/messages.de.js` **and** `messages.en.js`. Placeholders are written as `{name}` and must be identical in both files.
2. Use it in a component with `const { t } = useLanguage();` and `t("your.key", { name: value })`.
3. Weekday, month and department names that arrive from the API in German are mapped with `lbl(value)`. Add new departments to `LABELS_EN` in `messages.en.js`, otherwise they are shown unchanged.
4. Run `npm test`. The test `Messages › has the same keys in German and English` fails when one language is missing a key.

The imprint and the privacy policy are separate components per language (`Impressum.jsx` and `Datenschutz.jsx` for German, `pages/legal/ImpressumEn.jsx` and `DatenschutzEn.jsx` for English). The German text is authoritative.

### Reset or recreate the demo data

The seed is idempotent: on every start in `Development` it adds missing weekday check-ins and leaves existing ones alone. To remove your changes completely, drop the database and create it again:

```bash
cd backend
dotnet ef database drop
dotnet ef database update
dotnet run --launch-profile https
```

`dotnet ef database drop` deletes **all** data of the database named in your connection string. Use it only for the development database.

### Run the tests

```bash
# Backend, from the repository root
dotnet test backend.Tests/backend.Tests.csproj

# Frontend, in the frontend folder
npm test              # 231 unit tests
npm run lint
npm run test:e2e      # 43 browser tests, needs LocalDB and the API configuration
npm run test:report   # all tests plus an Allure report in allure-report/ (Node.js 22.18 or newer)
```

The end-to-end tests start the API and the frontend themselves (on the ports 7005 and 5176) and need Chromium once: `npx playwright install chromium`. Details are in [Development](#development).

### Create a database migration

After you change a model in `backend/Models`:

```bash
cd backend
dotnet ef migrations add DescribeYourChange
dotnet ef database update
dotnet ef migrations has-pending-model-changes
```

The last command should report no pending changes. Commit the files that appear in `backend/Migrations`.

### Allow another frontend address

The API accepts requests only from the origins listed in the CORS policy in `backend/Program.cs`: `http` and `https` on `localhost` with the ports 5173, 5174 and 5176. Add your origin to that list, or start Vite on one of these ports (`npm run dev -- --port 5176 --strictPort`). The frontend itself calls the API at `https://localhost:7005/api` (set in `frontend/src/api/api.jsx` and `frontend/src/pages/Login.jsx`).

## Architecture

```text
+------------------------------------------+
| Browser: React 19 single-page app (Vite) |
| pages, charts, i18n, in-memory token     |
+---------------------+--------------------+
                      | HTTPS, JSON
                      | Bearer access token + HttpOnly refresh cookie
                      v
+------------------------------------------+
| ASP.NET Core 10 Web API                  |
| Controllers: validate, authorise         |
+---------------------+--------------------+
                      |
                      v
+------------------------------------------+
| Services: business rules                 |
| check-ins, dashboard figures, auth       |
+---------------------+--------------------+
                      |
                      v
+------------------------------------------+
| EF Core + ASP.NET Core Identity          |
| SQL Server (LocalDB in development)      |
+------------------------------------------+
```

### Main components

| Component | Responsibility | Important files |
|---|---|---|
| Controllers | HTTP endpoints, role checks, input checks | `backend/Controllers/AuthController.cs`, `CheckInController.cs`, `DashboardController.cs`, `UserController.cs`, `AdminController.cs` |
| Services | Business rules: one check-in per day, period filters, quotas, ranking, token rotation | `backend/Services/CheckInService.cs`, `DashboardService.cs`, `UserService.cs`, `AuthService.cs` |
| Data | EF Core context, migrations, demo data | `backend/Data/AppDbContext.cs`, `SeedData.cs`, `backend/Migrations/` |
| Models and DTOs | Tables and API shapes | `backend/Models/`, `backend/Dto/` |
| API client | Axios instance with token and refresh handling | `frontend/src/api/api.jsx` |
| Auth context | Session restore, login, logout, roles | `frontend/src/contexts/AuthContext.jsx`, `frontend/src/routes/ProtectedRoute.jsx` |
| Pages | Sign-in, check-in, dashboards, manage, export, legal pages | `frontend/src/pages/` |
| Charts and cards | Recharts based charts, KPI cards, period bar | `frontend/src/components/DashboardCharts.jsx`, `StatCard.jsx`, `PeriodBar.jsx` |
| Period logic | Weeks, months, quarters, ISO weeks, limits to 2026 | `frontend/src/utils/zeitraum.js` |
| i18n | German and English texts, language switch | `frontend/src/i18n/`, `frontend/src/components/LanguageSwitch.jsx` |
| Tests | Backend unit and integration tests, frontend unit tests, browser tests | `backend.Tests/`, `frontend/src/__tests__/`, `frontend/e2e/` |
| CI | Build, tests and dependency scan on GitHub | `.github/workflows/ci.yml` |

### Technology stack

| Area | Technology |
|---|---|
| Backend | ASP.NET Core 10 Web API, Entity Framework Core 10 with SQL Server, ASP.NET Core Identity, JWT bearer authentication, Swagger (Swashbuckle) |
| Frontend | React 19, Vite 7, React Router 7, Axios, Recharts 3, lucide-react, react-hot-toast, jsPDF with jspdf-autotable |
| Tests | xUnit with `WebApplicationFactory` and EF Core InMemory, Vitest with React Testing Library, Playwright with axe-core |

### Data flow: an employee checks in

1. On the check-in page the employee chooses a card and presses **Einchecken**. The page sends `POST /api/CheckIn/set-status` with `{ "status": "Office" }`.
2. The Axios request interceptor adds the access token as `Authorization: Bearer <token>`.
3. ASP.NET Core validates the token. `CheckInController` requires the role `Mitarbeiter` and reads the user id from the token, never from the request body.
4. `CheckInService` stores one `CheckIns` row for today. If today already has an entry, it keeps the first status.
5. The API answers `200 OK`. The page shows a success toast, locks the cards and shows the note that you have checked in.

If the token has expired in step 3, the API answers `401`. The interceptor then calls `POST /api/Auth/refresh` (the refresh cookie is sent automatically), stores the new access token in memory and repeats the original request.

### Data flow: an admin reads the dashboard

1. `AdminDashboard` loads the employee list (`GET /api/User/mitarbeiter`) and then the figures for the chosen period and filters (`GET /api/Dashboard/overview`, `verlauf`, `heatmap`, `team-woche`).
2. `DashboardService` reads the check-ins of the period as a half-open interval, counts the statuses and returns totals, weekday distribution, department comparison and the top five.
3. The page turns the counts into quotas and passes them to the chart components.

## Configuration

The API reads its settings from the standard ASP.NET Core configuration: `appsettings.json`, `appsettings.<Environment>.json`, environment variables and user secrets. The repository contains **no** settings file with secrets. `backend/appsettings.Development.json` is git-ignored and you create it yourself.

| Key | Required | Default | Description |
|---|:---:|---|---|
| `ASPNETCORE_ENVIRONMENT` | No | `Production` (the `https` launch profile sets `Development`) | `Development` enables Swagger and seeds the demo data. Any other value does neither |
| `ConnectionStrings:DefaultConnection` | Yes | – | SQL Server connection string |
| `Jwt:Key` | Yes | – | Secret for signing access tokens, at least 32 characters |
| `Jwt:Issuer` | Yes | – | Token issuer, for example `CheckInAPI` |
| `Jwt:Audience` | Yes | – | Token audience, for example `CheckInUsers` |
| `Jwt:ExpiresInMinutes` | Yes | – | Lifetime of the access token, 15 is a sensible value |
| `Smtp:Host`, `Smtp:Port`, `Smtp:Username`, `Smtp:Password`, `Smtp:From` | No | – | Only for the optional invitation e-mail (`POST /api/Admin/invite`). The demo does not need it and no mail service is set up |
| `Frontend:Url` | No | – | Base address used in the links of invitation e-mails |

Fixed in the source code (change the code, not the configuration):

| Value | Where | Current value |
|---|---|---|
| Allowed browser origins (CORS) | `backend/Program.cs` | `localhost` ports 5173, 5174, 5176 over `http` and `https` |
| API address used by the frontend | `frontend/src/api/api.jsx`, `frontend/src/pages/Login.jsx` | `https://localhost:7005/api` |
| Refresh token lifetime | `AuthController.cs`, `AuthService.cs` | 7 days |
| Password rules | `backend/Program.cs` | at least 8 characters with upper case, lower case, digit and special character |
| Office target | `frontend/src/components/chartConfig.js` | 60 % |
| Year of the demo data | `frontend/src/utils/zeitraum.js` | 2026 |

### Example: `backend/appsettings.Development.json`

```json
{
  "ConnectionStrings": {
    "DefaultConnection": "Server=(localdb)\\MSSQLLocalDB;Database=CheckInDev;Trusted_Connection=True;TrustServerCertificate=True"
  },
  "Jwt": {
    "Key": "replace-with-a-random-key-of-at-least-32-characters",
    "Issuer": "CheckInAPI",
    "Audience": "CheckInUsers",
    "ExpiresInMinutes": 15
  }
}
```

### Example: environment variables

Nested keys use a double underscore:

```bash
export ConnectionStrings__DefaultConnection="Server=db.example.com;Database=CheckIn;User Id=checkin;Password=<secret>;TrustServerCertificate=True"
export Jwt__Key="<random key of at least 32 characters>"
export Jwt__Issuer="CheckInAPI"
export Jwt__Audience="CheckInUsers"
export Jwt__ExpiresInMinutes="15"
```

Never commit real keys or passwords.

## Operation

### Local environment

```bash
# terminal 1
cd backend
dotnet run --launch-profile https      # https://localhost:7005, http://localhost:5189

# terminal 2
cd frontend
npm run dev                            # usually http://localhost:5173
```

Stop both with `Ctrl+C`.

### Production

A production deployment is **not part of this project**, and the application needs work before it can run in production:

- There is no production bootstrap. Accounts are created only by the development seed, so a real deployment needs a way to create the first admin.
- CORS origins and the API address in the frontend are fixed to `localhost` and must become configurable.
- The refresh cookie is `Secure; SameSite=None`, so the API and the frontend must be served over HTTPS.
- Secrets (`Jwt:Key`, connection string) belong into environment variables or a secret store, never into files in the repository.

For the building blocks:

```bash
# API: publish a release build
dotnet publish backend/backend.csproj -c Release -o publish

# Frontend: static files in frontend/dist
cd frontend
npm run build
```

Apply migrations with `dotnet ef database update` (or generate a script with `dotnet ef migrations script`) before the first start.

### Health check

The API has no dedicated health endpoint. In `Development` the Swagger page answers while the API runs:

```bash
curl -k -f https://localhost:7005/swagger/index.html
```

`-k` accepts the self-signed development certificate. A request that needs the database proves it is reachable, for example a sign-in with the demo admin returns `200` and a token (the password is in the environment variable `ADMIN_PASSWORD`, so it does not end up in your shell history or in a file):

```bash
curl -k -X POST https://localhost:7005/api/Auth/login -H "Content-Type: application/json" -d "{\"email\":\"admin@checkin.de\",\"password\":\"$ADMIN_PASSWORD\"}"
```

### Logs

The API logs to the console of the terminal in which it runs (requests, EF Core warnings and errors, unhandled exceptions). No log files are written. The level follows the standard ASP.NET Core setting, for example:

```bash
export Logging__LogLevel__Default=Debug
```

The frontend logs to the browser console. Failed API calls also appear in the network tab of the browser's developer tools.

## API reference

All endpoints start with `https://localhost:7005` in development and need `Authorization: Bearer <accessToken>`, except the three `Auth` endpoints. Dates are `yyyy-MM-dd`. The JSON uses camelCase property names and the status values `Office`, `HomeOffice` and `Abwesend` as strings. Swagger UI at `/swagger` lists everything interactively in `Development`.

### Auth

| Method | Endpoint | Auth | Description |
|---|---|---|---|
| POST | `/api/Auth/login` | public | Signs in, returns the access token in the body and sets the refresh token as cookie `refreshToken` |
| POST | `/api/Auth/refresh` | public (cookie) | Issues a new access token and rotates the refresh cookie |
| POST | `/api/Auth/logout` | public (cookie) | Revokes the refresh token and clears the cookie |

### `POST /api/Auth/login`

Signs in a user.

**Request:**

```json
{
  "email": "admin@checkin.de",
  "password": "<password of the account>"
}
```

**Response:**

```json
{
  "accessToken": "<jwt>",
  "username": "admin@checkin.de",
  "email": "admin@checkin.de",
  "roles": ["Admin"]
}
```

The response also carries `Set-Cookie: refreshToken=...; HttpOnly; Secure; SameSite=None` with a lifetime of 7 days. The refresh token never appears in the body.

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `email` | `string` | Yes | Valid e-mail address |
| `password` | `string` | Yes | At least 8 characters |

### Employee endpoints (role `Mitarbeiter`)

These endpoints only ever return the data of the signed-in user.

| Method | Endpoint | Description |
|---|---|---|
| POST | `/api/CheckIn/set-status` | Records today's status, body `{ "status": "Office" }`. A second call on the same day keeps the first status |
| GET | `/api/CheckIn/checkin` | Latest check-in up to today (`status`, `timestamp`, `alreadyCheckedIn`); `404` if there is none. Future demo entries are ignored |
| GET | `/api/CheckIn/stats/me` | Own attendance statistics, optional `monat`, `jahr` |
| GET | `/api/CheckIn/dashboard/overview` | Own totals and weekday distribution for `von` and `bis` |
| GET | `/api/CheckIn/dashboard/verlauf` | Own monthly counts for `jahr` |
| GET | `/api/CheckIn/dashboard/heatmap` | Own office share per calendar week for `jahr` |

### Admin endpoints (role `Admin`)

| Method | Endpoint | Description |
|---|---|---|
| GET | `/api/Dashboard/overview` | Totals, weekday distribution, department comparison and top-5 ranking for `von` and `bis`; filters `abteilung`, `userId` |
| GET | `/api/Dashboard/verlauf` | Monthly counts for `jahr`; same filters |
| GET | `/api/Dashboard/heatmap` | Office share per calendar week for `jahr`; same filters |
| GET | `/api/Dashboard/team-woche` | Monday to Friday status per employee for the week that starts at `montag`; filter `abteilung` |
| GET | `/api/User` | All users including admins |
| GET | `/api/User/mitarbeiter` | Employees only (used by every selection list) |
| GET | `/api/User/{id}` | One user |
| GET | `/api/User/{userId}/checkins` | An employee's check-ins between `von` and `bis` |
| GET | `/api/User/stats`, `/api/User/stats/abteilungen` | Attendance statistics, optionally grouped by department |
| POST | `/api/User/{userId}/checkin` | Adds a check-in for a past day, body `{ "status": "Office", "datum": "2026-03-02" }` (`datum` optional, default today) |
| PUT | `/api/User/{userId}/checkin` | Overwrites an existing check-in, same body |
| GET | `/api/User/export` | Export rows, filters `monat`, `jahr`, `abteilung`, `userId` |
| POST | `/api/Admin/invite` | Sends an invitation e-mail. Needs the optional `Smtp:*` settings, not part of the demo |

### `POST /api/User/{userId}/checkin`

**Request:**

```json
{
  "status": "HomeOffice",
  "datum": "2026-03-03"
}
```

**Response `200 OK`:**

```json
{
  "gespeichert": true,
  "bestehenderStatus": null,
  "datum": "2026-03-03"
}
```

If the day already has an entry, the API answers `409 Conflict` with `gespeichert: false` and the existing status in `bestehenderStatus`. Use `PUT` to overwrite it.

| Parameter | Type | Required | Description |
|---|---|:---:|---|
| `status` | `string` | Yes | `Office`, `HomeOffice` or `Abwesend` |
| `datum` | `string` | No | Day of the check-in, not in the future. Default: today |

### Shape of the dashboard responses

`GET /api/Dashboard/overview` returns:

```json
{
  "gesamt": { "office": 98, "homeOffice": 67, "abwesend": 3, "total": 168 },
  "wochentage": [ { "label": "Mo", "office": 20, "homeOffice": 14, "abwesend": 0, "total": 34 } ],
  "abteilungen": [ { "label": "Vertrieb", "office": 30, "homeOffice": 10, "abwesend": 1, "total": 41 } ],
  "ranking": [ { "userId": "…", "name": "Jonas Weber", "abteilung": "Administration", "office": 18 } ]
}
```

`verlauf` returns twelve entries with the labels `Jan` to `Dez`. `heatmap` returns `[ { "woche": 1, "total": 40, "office": 24 } ]` per ISO calendar week. `team-woche` returns `[ { "userId": "…", "name": "…", "abteilung": "…", "tage": ["Office", null, "HomeOffice", "Office", "Abwesend"] } ]` for Monday to Friday, `null` meaning no check-in. The labels are German, the frontend translates them.

### Error codes

| Code | Meaning | Solution |
|---|---|---|
| `400` | Invalid input: `bis` before `von`, a check-in for a future day, a missing required field | Check parameters and formats |
| `401` | Not authenticated or token expired | Sign in again. The frontend refreshes the token automatically first |
| `403` | The role is not allowed to call this endpoint | Use an account with the right role |
| `404` | Resource not found: unknown employee, no check-in yet today | Check the id and the route |
| `409` | A check-in for this day already exists | Use `PUT` to correct it |
| `500` | Internal error | Read the API console and open an issue |

## Reference: data model, rules and commands

### Roles

| Role | Description | Can |
|---|---|---|
| `Mitarbeiter` (employee) | Regular user | Check in, see own statistics. Cannot call admin endpoints (`403`) |
| `Admin` | Administrator | See all data, filter, add and correct check-ins, export. The admin account is not an employee and appears in no selection list or chart |

Roles are enforced in the API with `[Authorize(Roles = ...)]`. The frontend only hides what a role cannot use.

### Data model

| Table | Important columns | Notes |
|---|---|---|
| `AspNetUsers` (`User`) | `Id`, `Email`, `FirstName`, `LastName`, `Abteilung` (department), password hash | ASP.NET Core Identity user; e-mail must be unique |
| `AspNetRoles`, `AspNetUserRoles` | role names, assignments | Identity tables |
| `CheckIns` | `Id`, `UserId`, `Status`, `Timestamp` | At most one entry per user and day |
| `RefreshTokens` | `Id`, `Token`, `UserId`, `ExpiresAt`, `CreatedAt`, `IsRevoked` | One row per issued refresh token; used and revoked tokens cannot be used again |

`Status` is `HomeOffice`, `Office` or `Abwesend`.

### Rules

- **One check-in per day.** Employees cannot change it, admins can correct it with `PUT`.
- **Future entries.** The demo seed contains check-ins up to the end of 2026. Today's check-in and the "latest check-in" ignore entries that lie in the future. Admins cannot add check-ins for the future.
- **Periods.** The frontend offers week (Monday to Sunday), month, quarter and year and sends inclusive `von` and `bis` dates. The service works with half-open intervals (`von` up to, excluding, the day after `bis`), so every time of the last day counts.
- **Quotas.** Office quota, home-office quota and absence quota are the share of the status among all check-ins of the period, rounded to whole percent. The target is 60 % office.
- **Ranking.** The five employees with the most office days in the period.
- **Heatmap.** One cell per ISO calendar week (2026 has 53). Weeks without data are marked as such.
- **Week grid.** Monday to Friday per employee, without admins.

### Demo passwords

The demo passwords are not stored in the repository. Choose them before the first start of the API, either as environment variables or as user secrets (`Seed:AdminPassword` and `Seed:EmployeePassword`, at least 8 characters with upper case, lower case, a digit and a special character):

```bash
cd backend
dotnet user-secrets init
dotnet user-secrets set "Seed:AdminPassword" "<choose a password>"
dotnet user-secrets set "Seed:EmployeePassword" "<choose a password>"
```

If you set nothing, the API creates random passwords at the first start and prints them once in its console (`Seed: Passwort für admin@checkin.de ...`). The passwords only apply when the accounts are created: an existing database keeps the passwords it was created with.

The browser tests read the same passwords from `E2E_ADMIN_PASSWORD` and `E2E_EMPLOYEE_PASSWORD`: locally from `frontend/.env.e2e` (template `frontend/.env.e2e.example`, the real file is git-ignored), in the CI they are generated for every run. Nothing in the repository contains a password, a key or a connection string with credentials. The CI fails if one of the former demo passwords appears again.

### Demo data

The seed runs only in the `Development` environment. It creates:

- the roles `Admin` and `Mitarbeiter`
- the admin `admin@checkin.de`
- eight employees (all with the same employee password, for example `l.mueller@checkin.de`) in the departments Softwareentwicklung, Administration, Kundenservice and Vertrieb
- a deterministic check-in for every weekday of 2026

It is idempotent: it adds only what is missing.

### Commands

| Task | Command |
|---|---|
| Start the API | `dotnet run --launch-profile https` (in `backend`) |
| Create or update the database | `dotnet ef database update` (in `backend`) |
| Backend tests | `dotnet test backend.Tests/backend.Tests.csproj` |
| Start the frontend | `npm run dev` (in `frontend`) |
| Build the frontend | `npm run build` |
| Lint | `npm run lint` |
| Frontend unit tests | `npm test`, `npm run test:watch`, `npm run test:coverage` |
| Browser tests | `npm run test:e2e` |
| Allure test report and the CheckIn test dashboard | `npm run test:report`, then `npx allure open ../allure-report` (in `frontend`); the dashboard has four pages in `allure-report/` (`checkin-dashboard.html`, `checkin-tests.html`, `checkin-coverage.html`, `checkin-runs.html`) |

### Tests at a glance

| Area | Tool | Tests |
|---|---|---|
| Backend, unit | xUnit, EF Core InMemory | 67 |
| Backend, integration | xUnit, `WebApplicationFactory` | 66 |
| Frontend | Vitest, React Testing Library, jsdom | 231 |
| End-to-end | Playwright (Chromium) against the real app | 25 |
| Accessibility | axe-core via Playwright, WCAG 2.1 A and AA, German and English | 18 |

Frontend coverage is about 91 % of the statements and 84 % of the branches.

## Explanation: design decisions

### Why the access token lives in memory

The short-lived access token (15 minutes) is kept only in a JavaScript variable and never written to `localStorage` or `sessionStorage`. Script injection (XSS) could read anything in those storages. The longer-lived refresh token sits in an `HttpOnly` cookie that scripts cannot read. After a page reload the app restores the session by calling `POST /api/Auth/refresh`, which the browser answers with the cookie.

### Why refresh tokens rotate

Every use of the refresh token issues a new one and revokes the old one. A stolen token can then be used at most once, and if the thief uses it first, the legitimate client's next refresh fails and the user has to sign in again. The API does not revoke the whole chain of tokens when it sees a reused one. The cookie is `Secure` and `SameSite=None` because the frontend and the API run on different ports (different sites), so the API must be served over HTTPS.

### Why the refresh call at app start never forces a logout

The public pages (imprint, privacy policy, sign-in) must open without a session. If the first refresh call failed with `401` and triggered the global "forced logout", every visitor would be thrown to the sign-in page. The interceptor therefore treats a `401` of the refresh call itself as "no session", not as "session expired".

### Why seeding is limited to `Development`

Demo accounts have fixed, well-known passwords. If the seed ran in every environment, a deployment would ship with known admin credentials. The side effect is that a real deployment has no accounts at all, see [Operation](#operation).

### Why the demo data is limited to 2026

The seed generates one deterministic check-in per weekday of the year 2026, which gives charts something to show. The frontend therefore clamps its date pickers and period navigation to 2026. Outside that year there is nothing to display.

### Why periods are half-open

A period `von` to `bis` includes the whole last day. With check-ins stored as date and time, a comparison `<= bis` would drop everything after midnight of `bis`. The service compares `von <= time < bis + 1 day` instead.

### Why the backend is not translated

The API returns data and status codes. Weekday, month and department labels in its responses are German for historical reasons. The frontend owns every user-facing text, which keeps one translation place (`messages.*.js`) and keeps the API stable for other clients. The price is a small mapping function (`lbl`) for those labels, and unknown values (a new department) stay German until they are added.

### Test strategy

The tests follow the pyramid: many fast unit tests, fewer API integration tests that run the whole pipeline with authentication and roles against an in-memory database, and a few browser tests for the main flows. Browser tests also run axe-core against every page in both languages. Automatic checks find only part of the accessibility problems, keyboard and screen reader use still have to be checked by hand. GitHub Actions runs the backend tests, lint, frontend tests, build, the browser tests (against a SQL Server service container) and a dependency scan on every push and pull request. A further job collects all results into the artifact `test-report` (Allure report and the CheckIn test dashboard) and can publish it on GitHub Pages when the repository variable `PUBLISH_REPORT` is `true`.

### Privacy by design

The app stores the minimum: name, e-mail, department, role, a password hash, the daily status and the refresh token. Employees see only their own data, admins see all. There is exactly one technically necessary cookie (`refreshToken`) and no tracking, analytics or third-party scripts and fonts. The language choice is kept in the browser's local storage and contains no personal data. The imprint and the privacy policy are placeholders for the fictional company "Muster Software GmbH". Replace and legally review them before any real use. The retention periods named in the policy are examples, the application does not delete data on its own.

## Development

### Clone the repository

```bash
git clone https://github.com/TranceMeli/CheckIn.git
cd CheckIn
```

### Install dependencies

```bash
cd frontend
npm install
npx playwright install chromium     # once, for the browser tests
cd ..
dotnet restore
```

### Start the development servers

See [Quick start](#quick-start). Start the API with `dotnet run --launch-profile https` in `backend` and the frontend with `npm run dev` in `frontend`.

### Run the tests

```bash
dotnet test backend.Tests/backend.Tests.csproj     # from the repository root
cd frontend
npm test                                           # unit tests
npm run test:e2e                                   # browser tests
```

The end-to-end tests start the API (`dotnet run --launch-profile https`) and the frontend (port 5176) themselves. They need LocalDB, the file `backend/appsettings.Development.json` and the migrations. The ports 7005 and 5176 must be free, otherwise the start fails instead of testing a foreign app. On a weekday the demo employee has already checked in, so the check-in test checks the locked state and only checks in on days without an entry (weekend). A failing test writes a trace to `frontend/test-results/`, open it with `npx playwright show-trace <file>`.

### Check code quality

```bash
cd frontend
npm run lint
npm run build
```

`npm run lint` must pass without errors. The axe tests require a colour contrast of at least 4.5:1 for text, so new colours are checked automatically.

### Working rules

- Add or update tests for changed behaviour. A bug fix comes with a test that fails without the fix.
- Put every user-facing text into both `messages.de.js` and `messages.en.js`.
- Comment the *why* (a rule, a constraint, a workaround), not the *what*. Delete commented-out code, Git keeps the history.
- Never commit secrets. `appsettings.Development.json` and `.env` files are git-ignored.
- Write commit messages in the imperative, for example `Add check-in correction endpoint`.
- Open pull requests against `main`. CI must be green.

### Branch convention

- `feature/<short-description>`: new feature
- `fix/<short-description>`: bug fix
- `docs/<short-description>`: documentation
- `chore/<short-description>`: maintenance and tooling

## Troubleshooting

| Problem | Possible cause | Solution |
|---|---|---|
| The API stops at start with `Cannot open database "CheckInDev" requested by the login` (error 4060) | The database does not exist (anymore) in the LocalDB instance | Run `dotnet ef database update` in `backend` |
| `dotnet ef database update` fails with `Cannot create file '…CheckInDev.mdf' because it already exists` (error 5170) | The instance lost the database, but its files are still in your user folder | Attach the files to keep the data: `sqlcmd -S "(localdb)\MSSQLLocalDB" -E -Q "CREATE DATABASE CheckInDev ON (FILENAME='C:\Users\<you>\CheckInDev.mdf'), (FILENAME='C:\Users\<you>\CheckInDev_log.ldf') FOR ATTACH"`. If you do not need the data, delete both files and update again |
| The API does not start: configuration value missing | `appsettings.Development.json` is missing or incomplete | Create it as described in [Configuration](#configuration) |
| Sign-in works but the browser shows a CORS error | The frontend runs on a port that is not in the CORS list | Start Vite on 5173, 5174 or 5176, or add the origin in `backend/Program.cs` |
| Requests fail with a certificate error | The HTTPS development certificate is not trusted | `dotnet dev-certs https --trust` and restart the browser |
| After a reload you are signed out although you did not sign out | The refresh cookie was not stored or sent: the API is used over plain `http`, or cookies from `localhost:7005` are blocked | Use the `https` launch profile and allow cookies for `localhost` |
| The dashboard shows no data | The seed did not run (not in `Development`) or the database is new | Run the API with `ASPNETCORE_ENVIRONMENT=Development` and start it once, the seed adds the data |
| The check-in page says you have already checked in | The seed filled every weekday of 2026 | Intended. Use another employee, a weekend or **Verwalten** as admin |
| The sign-in fails with a validation message | The password has fewer than 8 characters or the e-mail is not valid | Check the input. Demo passwords are in [Quick start](#quick-start) |
| `npm run dev` fails with an engine or syntax error | Node.js is older than 20.19 | Update Node.js |
| Another app answers on port 5173 | A different project uses the port | Start CheckIn with `npm run dev -- --port 5176 --strictPort` |
| Browser tests fail: "Executable doesn't exist" | Chromium for Playwright is not installed | `npx playwright install chromium` |
| Browser tests fail for every test with timeouts | The API did not start: database, settings file or migrations missing | Start the API by hand (`dotnet run --launch-profile https`) and read its error |
| Browser tests fail: "port 5176 is already in use" | Another process uses the port | Stop it or the running CheckIn dev server |
| Backend integration tests fail with "two database providers" | The test factory no longer removes the SQL Server options registration | Keep the removal of `IDbContextOptionsConfiguration<AppDbContext>` in `backend.Tests/Support/ApiFactory.cs` |
| `npm audit` reports findings | A new advisory for a dependency | Run `npm audit fix`. If it names a major update, plan that update. The dependency scan in CI shows the same result |

## Security

Report security vulnerabilities **not publicly through issues**. Use the private vulnerability reporting of the GitHub repository (tab *Security*, then *Report a vulnerability*) if it is enabled, otherwise contact the repository owner through their GitHub profile. This project has no separate `SECURITY.md`.

What the application does for security:

- **Authentication:** JWT access tokens (15 minutes) signed with `Jwt:Key`, refresh token rotation, refresh tokens stored server-side and revocable, `HttpOnly; Secure; SameSite=None` cookie.
- **Authorisation:** role checks in the API for every endpoint. Employee endpoints read the user from the token, so employees cannot access other people's data.
- **Passwords:** ASP.NET Core Identity hashing, minimum length 8 with upper case, lower case, digit and special character, unique e-mail addresses.
- **Brute-force protection:** after 5 wrong passwords an account is locked for 15 minutes (a correct password does not unlock it earlier, a successful login resets the count). The login endpoint also allows 10 attempts per minute and IP address. Both answer with `429 Too Many Requests` and a `Retry-After` header, and the login page shows how long to wait. Change the values with `Lockout:MaxFailedAttempts`, `Lockout:Minutes` and `RateLimiting:LoginPerMinute` in the configuration.
- **Transport:** HTTPS redirection in the API, secure cookie.
- **Input:** model validation, parameterised queries through EF Core.
- **Dependencies:** a weekly and per-push scan of NuGet and npm packages. At the time of writing the NuGet packages are clean. `npm audit` reported no findings at the time of writing.

Known limitations you must fix before real use: well-known demo passwords, a development-only seed with no first-admin process, no e-mail service, and no automatic data deletion.

## Further reading

- `README.md`: short project page with badges and screenshots
- `CONTRIBUTING.md`: contribution rules
- `tests.md`: test overview and results (German)
- `docs/testing.md`: detailed testing guide with run screenshots
- `docs/architecture.md`, `docs/api.md`, `docs/dashboard.md`, `docs/privacy.md`: the same topics in separate files
- [GitHub Issues](https://github.com/TranceMeli/CheckIn/issues): bug reports and questions
- [Diátaxis](https://diataxis.fr/): the documentation model used here
