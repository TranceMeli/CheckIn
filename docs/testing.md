# Testing

How to run, write and debug the tests of CheckIn. Which tests exist and how the last run went is listed in [tests.md](../tests.md) (in German).

## Prerequisites

| For | You need |
|-----|----------|
| Backend tests | [.NET 10 SDK](https://dotnet.microsoft.com/download) |
| Frontend tests | [Node.js](https://nodejs.org/) 22.12 or newer (required by Vitest 5), then `npm install` in `frontend`. The Allure report needs 22.18 or newer |
| End-to-end and accessibility tests | additionally SQL Server LocalDB, the file `backend/appsettings.Development.json` (see the [README](../README.md#quick-start)), applied migrations (`dotnet ef database update`) and, once, `npx playwright install chromium` |

The end-to-end tests need the ports **7005** (API) and **5176** (frontend) to be free. If something else is listening there, the start fails with an error instead of testing a foreign app.

Backend and frontend tests need neither a database nor running servers.

## Running tests

```bash
# Backend, from the repository root
dotnet test backend.Tests/backend.Tests.csproj

# Frontend, in the frontend folder
npm test                  # all unit tests once
npm run test:watch        # re-run on every change
npm run test:coverage     # with coverage report (frontend/coverage)
npm run lint              # static analysis
npm run test:e2e          # browser tests, starts the API and the frontend itself (needs frontend/.env.e2e, see below)
npm run test:report       # all of the above plus an Allure report, see below
```

Run a subset:

```bash
dotnet test backend.Tests/backend.Tests.csproj --filter "FullyQualifiedName~DashboardServiceTests"
npx vitest run src/__tests__/pages/CheckInPage.test.jsx
npx vitest run -t "shows the three status cards"
npx playwright test auth                 # only auth.spec.js
npx playwright test -g "signing out"     # by test name
```

The browser tests sign in with the demo accounts, so they need their passwords. Copy `frontend/.env.e2e.example` to `frontend/.env.e2e` (git-ignored) and fill in `E2E_ADMIN_PASSWORD` and `E2E_EMPLOYEE_PASSWORD`. The test run hands the same values to the API as `Seed:AdminPassword` and `Seed:EmployeePassword`. If the database already exists, the accounts keep the passwords from their creation, so enter those or create a fresh database.

Before a pull request, run at least the tests of the part you changed. If you changed the UI, run `npm run test:e2e` as well.

### What a run looks like

**Backend** (133 tests)

![Backend tests](screenshots/tests-backend.png)

**Frontend** (231 tests)

![Frontend tests](screenshots/tests-frontend.png)

**Frontend coverage** (91 % of statements, 84 % of branches)

![Frontend coverage](screenshots/tests-frontend-coverage.png)

**End-to-end and accessibility** (43 tests)

![End-to-end tests](screenshots/tests-e2e.png)

The images are rendered from the real console output of the runs. Test names are English. The few German words in quotes are UI texts the tests check, because the app itself is German.

### Allure report

`npm run test:report` (in `frontend`) runs the backend, frontend and browser tests one after another and builds an [Allure](https://allurereport.org/) report from all of them. Pass `-- --no-e2e` to skip the browser tests when LocalDB is not available, or `-- --report-only` to rebuild the report from the results of the last run.

The result has two parts. The **test report** is Allure's own report with every test, its steps, attachments and traces. The **CheckIn test dashboard** is made of four pages in the design of the app, each a single HTML file in `allure-report/`: `checkin-dashboard.html` (key figures and charts), `checkin-tests.html` (all tests), `checkin-coverage.html` (coverage by file) and `checkin-runs.html` (all recorded runs). They share one navigation and link to the test report.

![Allure report](screenshots/allure-report.png)

![CheckIn test dashboard](screenshots/test-dashboard.png)

| | |
|---|---|
| ![Tests page](screenshots/test-dashboard-tests.png) | ![Coverage page](screenshots/test-dashboard-coverage.png) |

![Runs page](screenshots/test-dashboard-runs.png)

```bash
cd frontend
npm run test:report                 # runs everything, writes ../allure-results and ../allure-report
npx allure open ../allure-report    # serves the report (opening index.html from disk does not work)
```

- Each suite writes its results with its own adapter: `Allure.Xunit` (backend), `allure-vitest` and `allure-playwright`. The adapters are **off in normal runs**. The script switches them on through the environment variables `ALLURE_CONFIG` (backend, path to a generated JSON file with the result folder) and `ALLURE_RESULTS_DIR` (Vitest and Playwright).
- The report (Allure 3, configured in `frontend/allurerc.mjs`) has one group per suite: *Backend (xUnit)*, *Frontend (Vitest)* and *Browser (Playwright)*. The suite is recognised by the `framework` label that each adapter sets.
- The script adds the label `layer` (`unit`, `integration`, `e2e`) to every result. The CheckIn test dashboard uses it for the testing pyramid.
- The pages of the CheckIn test dashboard are built by `frontend/scripts/test-dashboard.mjs` (also `npm run test:dashboard` on its own) from the Allure results and the history. The code is split into `scripts/dashboard/data.mjs` (reads the inputs), `layout.mjs` (header, navigation, styles) and `pages/*.mjs` (one file per page). They add what Allure does not know: the frontend coverage (needs the `--coverage` run that `npm run test:report` does), the accessibility checks, `npm audit` and the NuGet vulnerability scan. If `npm audit` or `dotnet` cannot run (for example offline), the entry shows *not available*.
  - **Dashboard:** the start page. A release recommendation at the top (not recommended with failed tests, check first when frontend coverage is below 80 %, otherwise recommended), key figures (total, passed, failed, skipped, flaky, duration), the pass rate of the last five runs, the current failures with their messages, the results by area and quick links. Below it, under *More detail*: the testing pyramid, duration by suite, the trend of the last 15 runs, the slowest tests and the quality checks.
  - **Tests:** every test with status, suite, layer and time. Search, filter by suite, layer and status (*Failed*, *Slow* = 2 s or more) and sort by time. Failed tests come first and show their message.
  - **Coverage:** totals, a summary by folder and a table of every file with statements, branches, functions and lines, sortable, with a filter for files below 80 %.
  - **Runs:** every recorded run, newest first, with result, number of tests, duration per suite and the change against the run before (new and removed tests).
  - The pages need no server and no external files. Search and sorting use a few lines of inline JavaScript, without it the full lists stay visible. They support dark mode and passed an axe check in light, dark and phone layout.
- **History:** every run appends one data point to `allure-history.jsonl` in the repository root (git-ignored). The trend charts of the dashboard need at least two runs. Delete the file to start a new history.
- The report is built even when a suite fails, so you see the failure with its steps, attachments and Playwright traces. The script then exits with an error.
- `allure-results/` and `allure-report/` are generated and git-ignored.

## Test types

| Type | Tool | Location | What it checks | Duration |
|------|------|----------|----------------|----------|
| Backend, unit | xUnit, EF Core InMemory | `backend.Tests/Unit` | services and seed data with a real `UserManager` | seconds |
| Backend, integration | xUnit, `WebApplicationFactory` | `backend.Tests/Integration` | the complete API with authentication, roles and status codes | seconds |
| Frontend | Vitest, React Testing Library, jsdom | `frontend/src/__tests__` | components, pages, routes, helpers, the API client | about 20 s |
| End-to-end | Playwright (Chromium) | `frontend/e2e` | login, access control, check-in, admin area and the language switch in a real browser | about 1 minute |
| Accessibility | axe-core via Playwright | `frontend/e2e/a11y.spec.js` | WCAG 2.1 A and AA on all pages in German and English, also at 390 px width | part of the e2e run |

The mix follows the test pyramid: many fast unit tests, fewer integration tests and a few e2e tests for the most important flows.

Not covered: load tests, cross-browser tests (Chromium only) and keyboard or screen reader use. axe finds only part of the accessibility problems, the rest needs a manual check.

## Writing tests

Rules for every level: a test checks **one behaviour**, does not depend on the results of other tests and has a **concrete assertion** (an expected value, not just "no error"). Test the failure cases too: wrong role, missing login, invalid input, empty data and boundary values.

**When you fix a bug, write the test that reproduces it first**, then fix the bug. The list in [tests.md](../tests.md#regressionstests) shows which bugs are covered this way.

### Backend, unit test

A service test creates data with `TestDb` and calls the service directly:

```csharp
public class CheckInServiceTests : IDisposable
{
    private readonly TestDb _db = new();
    public void Dispose() => _db.Dispose();

    [Fact]
    public async Task CheckIn_twice_on_the_same_day_keeps_the_first_status()
    {
        var user = await _db.AddUserAsync("a@test.de", "Anna", "Becker", "Vertrieb");
        // call the service, then assert against _db.Context
    }
}
```

### Backend, integration test

An API test uses `ApiFactory` through `IClassFixture` and calls the endpoints over HTTP:

```csharp
public class MyApiTests : IClassFixture<ApiFactory>
{
    private readonly ApiFactory _factory;
    public MyApiTests(ApiFactory factory) => _factory = factory;

    [Fact]
    public async Task Employee_gets_403_on_an_admin_route()
    {
        var email = $"{Guid.NewGuid():N}@test.de";
        await _factory.CreateUserAsync(email);                 // role "Mitarbeiter"
        var client = await _factory.LoginClientAsync(email);   // signs in and sets the bearer token

        var response = await client.GetAsync("/api/Dashboard/overview");

        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }
}
```

### Frontend

Pages and components are rendered with React Testing Library. Query by role or text (`getByRole`, `findByText`) rather than by CSS class where possible. The API client and `react-hot-toast` are replaced:

```jsx
const { api } = vi.hoisted(() => ({ api: { get: vi.fn(), post: vi.fn() } }))
vi.mock('../../api/api', () => ({ api }))

it('shows the three status cards', async () => {
  api.get.mockRejectedValue({ response: { status: 404 } })   // not checked in yet
  render(<CheckInPage />)
  expect(await screen.findByText('Home Office')).toBeInTheDocument()
})
```

Use `userEvent` for interactions and `findBy…` or `waitFor` for asynchronous output, never fixed waits.

### End-to-end

E2E tests live in `frontend/e2e/*.spec.js` and use the helpers from `helpers.js` (`login`, `hauptnavigation` and the demo accounts `ADMIN` and `MITARBEITER`):

```js
test('signing out leads back to the login', async ({ page }) => {
  await login(page, ADMIN)
  await page.getByRole('button', { name: 'Benutzermenü' }).click()
  await page.getByRole('menuitem', { name: /abmelden/i }).click()
  await expect(page).toHaveURL(/\/login$/)
})
```

Find elements by role and visible name (`getByRole`, `getByLabel`). Playwright waits until an element is ready on its own. Write e2e tests only for what really needs a browser, everything else belongs to the levels below.

A new page gets an entry in `a11y.spec.js`, once for German and once for English.

### Texts and languages

The app is German by default and can be switched to English. Every UI text lives in `frontend/src/i18n/messages.de.js` and `messages.en.js` and is read with `t("key")`.

- A new text needs a key in **both** files. The test `Messages › has the same keys in German and English` fails otherwise, and another one checks that the `{placeholders}` match.
- Component tests render without a provider, so they get German. To test English, store the language first and wrap the component in `LanguageProvider`:

```jsx
window.localStorage.setItem('checkin.lang', 'en')
render(<LanguageProvider><MemoryRouter><Navbar /></MemoryRouter></LanguageProvider>)
```

- E2E tests sign in with `login(page, ADMIN, 'en')` for English. `setLanguage(page, 'en')` does the same for pages without sign-in. Test the switch itself by clicking the `DE`/`EN` buttons, because `setLanguage` stores the language again on every page load.


## Test data and mocks

| Level | Data | Isolation |
|-------|------|-----------|
| Backend, unit | `TestDb` creates its own InMemory database per instance (a `Guid` as name). `AddUserAsync` and `AddCheckInAsync` create test data | each test class has its own database, `Dispose` cleans up |
| Backend, integration | `ApiFactory` starts the API with its own InMemory database per class. In the `Testing` environment **nothing is seeded**. The JWT key is a test value | tests in a class share the database, so each test creates its own users (`Guid` e-mail) |
| Frontend | The API client and the toasts are replaced with `vi.mock`, there is no network access. `src/test/setup.js` cleans up after each test (`cleanup`, `vi.restoreAllMocks`) and adds `matchMedia`, which jsdom does not provide | mocks are reset in `beforeEach` |
| E2E | The real app with the real LocalDB and the seed data (`Development` environment): every weekday of 2026, eight employees, the admin | tests share the database, so they run one after another (`workers: 1`) |

One quirk of the e2e tests: the seed data fills every weekday of 2026, so on a weekday the employee has already checked in. The check-in test then checks the locked state and only really checks in on days without an entry (weekend, another year). If you change test data in LocalDB, the seed restores it (it adds missing days but leaves existing entries alone).

Since EF Core 9, `AddDbContext` also registers the SQL Server configuration as an `IDbContextOptionsConfiguration`. `ApiFactory` removes it, otherwise two database providers are active. Keep that when you change the factory.

## CI

The pipeline is in [`.github/workflows/ci.yml`](../.github/workflows/ci.yml). It runs on every push to `main`, on every pull request and every Monday at 05:00 UTC.

| Job | Steps | Blocks the pull request |
|-----|-------|-------------------------|
| Backend | `dotnet test` (Release, .NET 10) | yes |
| Frontend | `npm ci`, `npm run lint`, `npm test`, `npm run build` (Node 22) | yes |
| End-to-end | SQL Server service container, `dotnet ef database update`, Playwright (Chromium, German and English accessibility checks included). Runs after Backend and Frontend are green | yes |
| Test report and dashboard | Collects the Allure results of the three jobs above (also when one of them failed), adds the frontend coverage and builds the Allure report and the CheckIn test dashboard. Uploads them as the artifact `test-report` | no |
| Build site, Deploy site | Put the report on GitHub Pages in two jobs. Only on `main` and only when the repository variable `PUBLISH_REPORT` is `true`, see below | no |
| Dependency scan | `dotnet list package --vulnerable`, `npm audit --audit-level=high` | no (`continue-on-error`) |

The scan does not block so that a new finding in a development tool does not turn every pull request red. The job still shows that something has to be updated.

**End-to-end job:** a first step generates random passwords and a token key for this run (masked in the log, never stored). It then starts a SQL Server 2022 container with a generated password, creates the schema with `dotnet ef database update` and lets Playwright start the API and the frontend. The API runs with `--no-launch-profile` and gets its settings (`ASPNETCORE_ENVIRONMENT`, `ASPNETCORE_URLS`, connection string, JWT key, passwords of the demo accounts) from environment variables of the job, so no credential is stored in the repository. On failure the Playwright report and the traces are attached to the run as the artifact `playwright-report`.

**Report and dashboard in CI:** every run produces the artifact `test-report` (download it from the run page, then open `checkin-dashboard.html`, or serve the folder with `npx allure open <folder>`). The history for the trend charts is handed from run to run through the Actions cache (`allure-history.jsonl`). A cache entry that is not used for seven days is deleted, the weekly scheduled run keeps it alive. A pull request starts from the history of `main` but its own runs do not flow back.

**Publishing the report as a web page (optional):** the job *Publish report* is off until you switch it on:

1. In the repository settings under *Pages*, set the source to **GitHub Actions**.
2. Under *Settings, Secrets and variables, Actions, Variables* add the variable `PUBLISH_REPORT` with the value `true`.
3. The next run on `main` publishes the dashboard at `https://<owner>.github.io/<repo>/` (here `https://trancemeli.github.io/CheckIn/`). The Allure report is below `/report/`.

The publishing is split into two jobs on purpose: *Build site* checks that all pages exist and uploads them, *Deploy site* starts only afterwards. If the deploy fails once (for example because the upload is not yet visible), it waits 30 seconds and tries a second time. Afterwards the job requests every published page and fails if one is missing. To test the second attempt, start the workflow by hand (*Actions, CI, Run workflow*) on `main` with *simulate_first_failure* ticked: the first attempt then counts as failed on purpose.

GitHub Pages of a public repository are public. The report contains test names, durations, coverage and failure messages, but no secrets (the CI creates the keys, passwords and the database for each run).

A red run: open the failed step in the *Actions* tab, the error is in the log. If you can reproduce it locally with the commands above, it is not a CI problem.

## Debugging

**Backend**

```bash
dotnet test backend.Tests/backend.Tests.csproj --filter "FullyQualifiedName~AuthApiTests" --logger "console;verbosity=detailed"
```

For integration tests, print the status code and the body first (`await response.Content.ReadAsStringAsync()`). If the factory reports "two providers", the removal of the `IDbContextOptionsConfiguration` in `ApiFactory` has been lost.

**Frontend (Vitest)**

- `npm run test:watch` runs only the affected tests and restarts on every change.
- `screen.debug()` prints the rendered HTML, `logRoles(container)` (from `@testing-library/react`) lists the roles and names that `getByRole` can find.
- "Unable to find …" often means the output appears asynchronously: use `findBy…` instead of `getBy…`.

**E2E (Playwright)**

```bash
npx playwright test --headed                 # visible browser
npx playwright test --ui                     # interactive UI with a timeline
npx playwright test --debug                  # step by step
npx playwright show-trace test-results/<folder>/trace.zip
```

On a failure, Playwright writes a trace and a page snapshot (`error-context.md`) to `frontend/test-results/`. The trace shows every step with a screenshot, the network calls and the console.

Common causes:

| Symptom | Cause |
|---------|-------|
| All tests run into timeouts | The API does not start: LocalDB, `appsettings.Development.json` or the migrations are missing. `dotnet run --project backend --launch-profile https` shows the error |
| "Port 5176 is already in use" | Another app uses the port. Stop it, or stop the running CheckIn instance |
| Login fails | The seed data is missing (created only in `Development`) or the passwords were changed |
| Request blocked by CORS | The backend only allows the ports 5173, 5174 and 5176 (`backend/Program.cs`) |

**axe errors** name the rule, the elements (selector) and, for contrast errors, the measured colours and the required ratio. Example: `color-contrast … foreground color: #0d9488 … expected 4.5:1`. Change the colour, not the test.

## Conventions

- **Location:** backend unit tests in `backend.Tests/Unit/<Class>Tests.cs`, API tests in `backend.Tests/Integration/<Area>ApiTests.cs`, frontend tests in `frontend/src/__tests__/` with the same structure as `src` (`pages`, `components`, `routes`, `api`, `utils`), e2e tests in `frontend/e2e/<topic>.spec.js`.
- **Names:** all test names are English. Backend tests are sentences with underscores that state the result (`Admin_can_add_a_check_in_for_a_past_day`), frontend and e2e tests are plain sentences (`it('shows the three status cards')`). Texts of the German UI that a test looks for (button names, headings) stay German and go in quotes (English texts only in tests that switch the language), for example `signs out via "Abmelden"`.
- **Structure:** arrange, act, assert, in that order and without logic in the test (no loops or conditions that hide the result). The date-dependent check-in e2e test is an exception and explains why in a comment.
- **Independent:** no test relies on another. Each creates its own data and does not clean up other people's data.
- **Stable:** no fixed waits (`sleep`, `waitForTimeout`) and no dependence on the time of day unless it is part of the test. Flaky tests get fixed, not skipped.
- **Behaviour, not implementation:** assert what users or callers see, not internal variables or private methods.
- **Comments:** only the *why* (a rule, an edge case, a workaround), not the *what*.
- **Before merging:** `dotnet test`, `npm test`, `npm run lint` and, for UI changes, `npm run test:e2e` pass. New colours need a contrast of at least 4.5:1 (the axe test checks it).
- **Documentation:** when the number or kind of tests changes, update `tests.md`.
