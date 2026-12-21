# CheckIn

![CI](https://img.shields.io/github/actions/workflow/status/TranceMeli/CheckIn/ci.yml?branch=main&style=for-the-badge&label=CI)
[![Test dashboard](https://img.shields.io/badge/Test_dashboard-live-0D9488?style=for-the-badge)](https://trancemeli.github.io/CheckIn/)
![Version](https://img.shields.io/badge/version-3.0-0D9488?style=for-the-badge)
![ASP.NET Core](https://img.shields.io/badge/ASP.NET_Core-10.0-512BD4?style=for-the-badge&logo=dotnet)
![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react)
![MSSQL](https://img.shields.io/badge/MSSQL-LocalDB-CC2927?style=for-the-badge&logo=microsoftsqlserver)
![Entity Framework](https://img.shields.io/badge/Entity_Framework-Core-512BD4?style=for-the-badge)

CheckIn is a web app where employees record their daily work location (Office, Home Office or Absent) and admins analyse attendance by department, employee and period.

> CheckIn is a **fictional demo project**. All employees, departments, company details and check-in data are made-up seed data, and the app is not production-ready as it is (see [Known limitations](#known-limitations)).

![CheckIn dashboard](docs/screenshots/admin-dashboard-top.png)

<details>
<summary>More screenshots</summary>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-dashboard.png" alt="Admin dashboard">
      <p align="center"><b>Admin: dashboard</b></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/mitarbeiter-statistik.png" alt="Employee statistics">
      <p align="center"><b>Employee: statistics</b></p>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-verwalten.png" alt="Verwalten">
      <p align="center"><b>Admin: add or correct check-ins</b></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/mitarbeiter-checkin.png" alt="Check-in">
      <p align="center"><b>Employee: check-in</b></p>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/screenshots/admin-dashboard-en.png" alt="Admin dashboard in English">
      <p align="center"><b>Admin: dashboard in English</b></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/screenshots/login-en.png" alt="Sign-in in English">
      <p align="center"><b>Sign-in in English</b></p>
    </td>
  </tr>
</table>

<p>
  <img src="docs/screenshots/mobil-checkin.png" alt="Check-in on a phone" width="240">
  <img src="docs/screenshots/mobil-statistik.png" alt="Statistics on a phone" width="240">
</p>

</details>

## Features

- **Daily check-in:** employees pick Office, Home Office or Absent once a day.
- **Admin dashboard:** KPI cards, a Monday-to-Friday team grid, trend against a 60 % office target, weekday and department charts, a year heatmap and rankings. Filter by week, month, quarter or year, by department and by employee. See [Dashboard and charts](docs/dashboard.md).
- **Employee statistics:** the same charts, limited to your own data.
- **Add and correct check-ins:** admins can add a check-in for any past day, correct an existing one and see who has not checked in yet.
- **CSV and PDF export** of filtered attendance records.
- **Role-based access** for `Admin` and `Mitarbeiter` (employee), enforced in the API.
- **Secure sessions:** short-lived JWT access token kept in memory, refresh token rotated on every use and stored in an HttpOnly cookie. See [Architecture](docs/architecture.md#authentication-flow).
- **German and English:** a `DE | EN` switch in the header (and on the sign-in and legal pages) changes the whole interface, including charts, dates, the imprint and the privacy policy. German is the default, the choice is remembered in the browser.
- **Responsive UI** from phones to 24" monitors, with a bottom tab bar on small screens.
- **GDPR-oriented pages:** public imprint (`/impressum`) and privacy policy (`/datenschutz`), see [Privacy](docs/privacy.md).

## Prerequisites

- [.NET 10 SDK](https://dotnet.microsoft.com/download)
- [Node.js](https://nodejs.org/) 20.19 or newer to run the app (Vite 7), 22.12 or newer to run the frontend tests (Vitest 5)
- SQL Server LocalDB (included with Visual Studio) or another SQL Server instance
- The EF Core CLI: `dotnet tool install --global dotnet-ef`

## Quick start

1. Create `backend/appsettings.Development.json` (it is git-ignored). See [Configuration](#configuration) for the keys:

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

2. Start the API. It creates the schema with the migrations and, in `Development`, seeds demo data.

   ```bash
   cd backend
   dotnet ef database update
   dotnet run --launch-profile https   # https://localhost:7005, Swagger at /swagger
   ```

3. Start the frontend in a second terminal:

   ```bash
   cd frontend
   npm install
   npm run dev   # usually http://localhost:5173
   ```

4. Open the printed URL and sign in with a demo account: `admin@checkin.de` (Admin) or `l.mueller@checkin.de` (Employee). The passwords are the ones you chose for the seed (see below) or the random ones the API printed at its first start.

   The demo passwords are not stored in the repository. Choose them before the first start of the API, either as environment variables or as user secrets (`Seed:AdminPassword` and `Seed:EmployeePassword`, at least 8 characters with upper case, lower case, a digit and a special character):

   ```bash
   cd backend
   dotnet user-secrets init
   dotnet user-secrets set "Seed:AdminPassword" "<choose a password>"
   dotnet user-secrets set "Seed:EmployeePassword" "<choose a password>"
   ```

   If you set nothing, the API creates random passwords at the first start and prints them once in its console (`Seed: Passwort für admin@checkin.de ...`). The passwords only apply when the accounts are created: an existing database keeps the passwords it was created with.

   The seed creates the admin, eight employees (all with the employee password) and a check-in for every weekday of 2026. Seeding is idempotent: missing days are added and existing entries stay untouched.

The API only accepts requests from the origins in the CORS policy in [`backend/Program.cs`](backend/Program.cs): `localhost` ports 5173, 5174 and 5176. If Vite picks another port, free port 5173 or add the origin there.

## Configuration

| Key | Description | Required |
|-----|-------------|----------|
| `ConnectionStrings:DefaultConnection` | SQL Server connection string | yes |
| `Jwt:Key` | Secret for signing access tokens, at least 32 characters | yes |
| `Jwt:Issuer` | Token issuer, for example `CheckInAPI` | yes |
| `Jwt:Audience` | Token audience, for example `CheckInUsers` | yes |
| `Jwt:ExpiresInMinutes` | Access token lifetime, 15 is a sensible value | yes |

Put them in `backend/appsettings.Development.json`, in environment variables (`Jwt__Key`) or in your deployment's secret store. Never commit real keys or passwords.

## Tests

```bash
dotnet test backend.Tests/backend.Tests.csproj   # backend, from the repository root

cd frontend
npm test                                         # frontend
npm run lint
npm run test:e2e                                 # browser tests, needs LocalDB, `frontend/.env.e2e` (template `.env.e2e.example`) and a one-time `npx playwright install chromium`
npm run test:report                              # all tests plus an Allure report and a dashboard in allure-report/
```

407 automated tests cover the services, the seed data, the API with authentication and roles, the React components and pages, and the main flows in a real browser: 133 backend, 231 frontend and 43 end-to-end tests, 18 of them automated accessibility checks in German and English (axe, WCAG 2.1 AA). GitHub Actions runs all of them on every push and pull request, the browser tests against a SQL Server container. Results and screenshots are in [tests.md](tests.md). The latest run of the main branch is published as a [live test dashboard](https://trancemeli.github.io/CheckIn/) with all tests, the coverage per file and the history of runs.

### What the tests caught

- Demo check-ins dated in the future counted as the "latest check-in", so the check-in page looked as if the user had already checked in.
- The session restore at app start ended in a forced logout and a redirect to `/login`, which made the imprint and the privacy policy unreachable without signing in.
- The imprint and the admin account named different people.
- axe found low colour contrast, selects without a name, a week grid without table rows, scrollable tables that the keyboard could not reach and a language switch whose accessible name did not contain its visible text.
- The dependency scan found critical findings in the test tooling (`vitest`, `cross-spawn`) and `dompurify`.

Regression tests also guard that the access token identifies the user by id (not by name or e-mail) and that employee endpoints never return other people's data.

## Documentation

- [Architecture](docs/architecture.md): tech stack, project structure, authentication flow, domain terms
- [API reference](docs/api.md)
- [Dashboard and charts](docs/dashboard.md)
- [Privacy (GDPR)](docs/privacy.md)
- [Testing guide](docs/testing.md): running, writing and debugging tests, CI
- [Live test dashboard](https://trancemeli.github.io/CheckIn/): results, coverage and history of the latest CI run

## Known limitations

- There is no e-mail service: accounts come from the seed data, users cannot be invited by e-mail.
- Demo accounts have fixed, well-known passwords. They are only created in the `Development` environment, so never run a production deployment as `Development`.
- Demo data and all year filters are limited to 2026.
- Accessibility is only checked automatically (axe). Keyboard and screen reader use have not been tested by hand.

## Contributing

Bug reports and pull requests are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md).

## Support

Open an issue on [GitHub Issues](https://github.com/TranceMeli/CheckIn/issues).

## License

[MIT](LICENSE)
