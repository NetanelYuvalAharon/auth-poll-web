# auth-poll-web

Angular 22 (standalone components, signals) client for `auth-poll-server`: **authentication and
polls**.

| Page      | Path         | Access          | What it does                                             |
|-----------|--------------|-----------------|----------------------------------------------------------|
| Register  | `/register`  | logged out only | create an account (name, nickname, password)             |
| Login     | `/login`     | logged out only | log in (name, password)                                  |
| Polls     | `/polls`     | logged in       | all polls with creator, status, votes and time left (home page) |
| New poll  | `/polls/new` | logged in       | create a poll                                            |
| Poll      | `/polls/:id` | logged in       | vote, follow the results, end your own poll              |
| Profile   | `/profile`   | logged in       | your account details (`/api/auth/me`)                    |

## Run

Requires Node.js 22.22.3+, 24.15+ or 26+ (Angular 22's minimum) and a running `auth-poll-server`.

```powershell
npm install
npm start
```

Opens on `https://localhost:4200`. `npm start` generates a self-signed certificate in `./certs`;
accept the browser warning. The API URL is set in
`src/environments/environment*.ts` (default `https://localhost:3000/api`).

## Tests

Unit tests use [Vitest](https://vitest.dev) through Angular's test runner (`@angular/build:unit-test`),
in a simulated browser (jsdom). They don't need the API server: HTTP calls go to Angular's
`HttpTestingController`.

```powershell
npm test                     # watch mode: re-runs on every change
npm test -- --watch=false    # run once
```

Tests sit next to the code as `*.spec.ts`; shared test data and helpers are in `src/app/testing/`.
They cover the auth service, interceptor and guards, the poll service, the countdown and status
helpers, and the login, new poll, poll and pie components.

On GitHub, the **CI** workflow (`.github/workflows/ci.yml`) runs the tests and the production
build on every pull request and after each merge to `main`.

## How polls work

- **Create**: a question (up to 255 characters), 2–4 options and a duration of 1–60 minutes.
- **Vote**: click an option. There is no separate Vote button, and votes are final. Results are
  shown after you vote, or once the poll is over.
- **Results**: votes and percentage per option as bars. Closed polls also show a pie chart
  (`poll-pie.ts`).
- **Countdown**: open polls show the time left. It turns red in the last 30 seconds and fades out
  when the poll ends.
- **End early**: only the creator sees "End poll now"; the server enforces the same rule.
- **Live updates**: while a poll is open, its page refreshes the results about every 5 seconds. It
  pauses while the tab is hidden, backs off after errors and stops once the poll is closed.

The code is in `src/app/pages/polls/` (pages) and `src/app/core/poll.service.ts` (API calls).

## How auth works

- `AuthService` calls register/login, stores the JWT in `localStorage`, and exposes
  `currentUser` / `isLoggedIn` signals.
- `authInterceptor` adds `Authorization: Bearer <token>` to API requests and logs the user out
  on a `401`.
- `authGuard` protects `/polls` and `/profile`; `guestGuard` keeps logged-in users away from
  login/register.
