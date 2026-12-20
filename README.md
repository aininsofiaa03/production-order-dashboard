# Production Order Dashboard

A small production order management application for manufacturing teams. Create orders, view them by status and due date, move them through Pending, In Progress and Completed, and choose a light or dark theme. A transparent, illustrative priority indicator highlights orders with nearer due dates and larger quantities; it is a heuristic, not an AI model.

## Live demo

[Open the live dashboard](https://production-order-dashboard-x0au.onrender.com/) and sign in with `manager` / `manager123`. This is a shared public demo: do not enter sensitive data. Free hosting may take a minute to wake up, and changes to demo orders are erased when the service sleeps, restarts or redeploys; the seven sample orders are restored on a fresh database.

## Run locally

Requirements: Node.js 24 or later (the app uses the built-in `node:sqlite` module) and npm. Node may print an experimental SQLite warning.

```bash
npm ci
npm run build
npm start
```

Open http://localhost:3000 and sign in with the demo account `manager` / `manager123`. The sign-in screen can fill these values for you. Data persists in `data/orders.sqlite`, which is created automatically. The database starts empty. Set `PORT` to change the server port or `DB_PATH` to change the database path. Do not commit the database: it is ignored by Git.

For development, run `npm run server` in one terminal and `npm run dev` in another, then open the Vite URL shown in the terminal. Vite proxies `/api` to port 3000. If `PORT` is changed, update the Vite proxy in `vite.config.js` too.

Run tests with `npm test`. Run `npm run build` to verify the production frontend build.

## Optional Render demo deployment

This repository includes a `render.yaml` Blueprint for a free Render web service. The deployment builds the Vue app and runs the Express server with secure cookies behind Render's HTTPS proxy. Render generates a session secret; the shared demo account remains `manager` / `manager123`. This is a public demo account, so do not enter sensitive information.

Render's free web service uses an ephemeral filesystem. Changes to SQLite orders and in-memory sessions are lost on redeploy, restart, or idle spin-down. A fresh database is populated with seven sample orders from `server/demo-seed.js` (enabled on Render by `SEED_DEMO=true`). Local databases stay unchanged; seeding is off locally by default. The first request after inactivity can take time while the service wakes up. This is suitable only for an assessment demo; use persistent storage and production authentication for a real service. See [Render's free service documentation](https://render.com/docs/free).

## API

Order endpoints require the demo session. First send `POST /api/session` with JSON `{ "username": "manager", "password": "manager123" }` and include the returned session cookie in subsequent requests. `GET /api/session` reports the current session, and `DELETE /api/session` signs out.

- `GET /api/orders?page=1&limit=10&status=Pending&dueDate=2027-01-10` - paginated orders ordered by due date (ascending by default) then ID, plus pagination metadata and counts for all statuses. `status` and exact `dueDate` are optional; `sort` is `due_asc` or `due_desc`; `limit` is 1-100. The response has `orders`, `pagination`, and `counts` properties.
- `POST /api/orders` - JSON: `{ "productName": "Pump", "quantity": 10, "dueDate": "2027-01-10" }`. Creates a Pending order and returns it with HTTP 201.
- `PATCH /api/orders/:id` - JSON: `{ "status": "In Progress" }`. Returns the updated order. Allowed values are `Pending`, `In Progress`, and `Completed`.

Invalid inputs return HTTP 400, an unknown order returns 404, and unexpected server errors return 500. Error responses have an `error` string. Quantities are positive whole numbers up to one billion; product names are trimmed and limited to 120 characters; due dates are validated calendar dates in `YYYY-MM-DD` format.

## Architecture and decisions

The Vue 3 single-page application uses Pinia to hold order data and request state. It calls an Express REST API, which validates inputs and reads/writes SQLite through Node's built-in SQLite driver. A production build is served by the same Node process:

```text
Browser (Vue + Pinia) --> Express REST API --> SQLite file
```

Vue and Pinia keep the view and state management explicit. Express keeps the API small and familiar. SQLite makes local setup and persistence straightforward without an external server; the built-in driver avoids a native dependency. The schema and indexes are created in `server/db.js`. WAL mode improves read/write concurrency for a single-node prototype. No seeded or production data is required.

## Testing strategy

Vitest unit tests cover calendar-date validation. The backend Vitest/Supertest integration suite exercises the API against a fresh in-memory SQLite database for each test. It covers creation and persistence, invalid names, quantities and dates, status updates, missing orders, filtering and pagination. These tests cover the HTTP contract and database integration without touching local data. The production build verifies that the frontend compiles; browser and accessibility end-to-end tests are useful next steps.

## Scaling and production improvements

Pagination limits data transferred and rendered; indexes support due-date ordering and status filtering. SQLite is appropriate for a single-instance prototype but its single-writer model and local file storage constrain horizontal scaling. For multiple instances, migrate to managed PostgreSQL, use connection pooling, add database migrations, and replace offset pagination with cursor-based pagination for large, frequently changing datasets. Measure queries and add indexes based on observed workloads. Cache aggregate counts if they become expensive, with explicit invalidation or a short TTL. Put stateless API replicas behind a load balancer; add observability, backups and recovery procedures. If organizational scale warrants it, make order management an independently deployed service owning its database and publish versioned order events via a transactional outbox to downstream scheduling or notifications. Make consumers idempotent and plan for retries and eventual consistency.

## Assumptions and limitations

- The application has a shared demo account and server-side cookie session for local evaluation only. Credentials default to manager / manager123 and can be changed using `DEMO_USERNAME` and `DEMO_PASSWORD`. `SESSION_SECRET` sets the signing secret (otherwise a random secret is generated at each restart). Set `SECURE_COOKIES=true` when using HTTPS. Sessions are kept in server memory and are lost on restart. There is no per-user authorization, persistent session store, login rate limiting, full CSRF protection, audit trail, or tenant isolation. Do not expose this demo publicly without production identity management, HTTPS, a shared persistent session store, rate limiting, CSRF protection, and access controls.
- Any listed status can be set through the API; the UI allows returning an in-progress order to Pending; completed orders show Done. Past due dates are accepted to support late orders.
- Due dates are calendar dates, not timestamps. Relative due labels use the browser's local day.
- Priority is a deterministic demo heuristic: 70 points decay exponentially with days until due and up to 30 points reflect quantity; it is clamped to 1-99. It is not a forecast or a substitute for capacity planning. Completed orders are scored the same way as other orders.
- The example image is a visual reference; the prototype starts with an empty database.

## Stakeholder explanation

This dashboard brings order details and progress into one place, reducing the need to chase updates across spreadsheets and messages. Managers can create work, see what is due soon, and update its status in a few clicks. The simple priority indicator provides a starting point for deciding what to review next. With future integrations to scheduling, inventory and notifications, this foundation could help automate routine coordination toward SuDu AI's goal of automating 80% of routine operations; this prototype alone does not measure or achieve that target.

## AI Usage Log

This project was created with assistance from OpenAI Codex in the conversation containing this assessment. The following records the user prompts and relevant outputs used for this implementation; the reference image and the full assessment text were supplied as attachments.

1. **Exact prompt:** "could you help me with this task?" (with a screenshot of the recruitment email).
   **Relevant output:** Codex inspected the existing workspace, noted it was a Next.js booking project, and asked for the actual pre-task instructions after the link in the screenshot could not be accessed.
   **Use:** Established that the existing project was unrelated and requested the missing brief.
2. **Exact prompt:** "this is pre task link: https://aserious.sg.larksuite.com/wiki/W3GvwbDguiQxgOkHSYhlfwLpgko

attached image is example provided" (with the full brief as pasted text and a dashboard reference image).
   **Relevant output:** Codex read the supplied brief and produced the Vue/Pinia frontend, Express/SQLite API, tests, and documentation in this repository. Its implementation used paginated orders, validation, status updates, and a deterministic priority heuristic; see the source files and test suite for the relevant generated output.
   **Use:** The generated implementation and documentation form the initial submission. Review and validate the application and update this log to record any subsequent AI prompts, responses, and modifications before submitting.

3. **Exact prompt:** "does in task spesify we need to follow example theme?(like colour?)" (with a screenshot of the dashboard).
   **Relevant output:** Codex explained that the supplied brief does not require matching the example colours and identified question marks appearing in place of symbols.
   **Use:** Clarified the visual requirements and identified a display issue.
4. **Exact prompt:** "shall we change the colour? what do you think? and resolve ? symbol for New order?"
   **Relevant output:** Codex proposed a blue-and-teal palette and updated the dashboard accents and malformed symbols.
   **Use:** Applied the visual changes and corrected affected labels.

5. **Exact prompt:** "shall we add Due date beside Sort by like the example?" (with screenshots).
   **Relevant output:** Codex added a due-date filter to the dashboard and API, with a test covering filtering across pages and date validation.
   **Use:** Applied the filter and verified it through the backend test suite.

6. **Exact prompt:** "shall we improve to like this?" (with a dashboard screenshot).
   **Relevant output:** Codex updated the status summary cards, overdue row styling and sort control, and added an API test for sorting.
   **Use:** Adapted the dashboard to the visual reference and implemented due-date sorting.

7. **Exact prompt:** "shall we add dark theme too?"
   **Relevant output:** Codex added a light/dark theme toggle, system preference detection, and browser preference persistence.
   **Use:** Applied a dark theme to the dashboard and its controls.

8. **Exact prompt:** "shall we add sign in page too? like the demo/example" (with a sign-in screenshot).
   **Relevant output:** Codex added a demo sign-in page, cookie-based sessions and API protection, and documented the demo security limitations.
   **Use:** Added local demo sign-in and sign-out.

9. **Exact prompt:** "for dark mode, remove dark, just icon is enough" (with a dashboard screenshot).
   **Relevant output:** Codex made the theme toggle icon-only while retaining its accessible label.
   **Use:** Simplified the dashboard header.

10. **Exact prompt:** "shall we remove this from bottom?" (with a screenshot of the priority explanation).
   **Relevant output:** Codex removed the footer explanation, retaining the priority information tooltip.
   **Use:** Simplified the dashboard layout.

11. **Exact prompt:** "do you have better suggestion for pagination? should we put Chevron arrows?" (with a screenshot).
   **Relevant output:** Codex replaced the pagination labels with accessible chevron controls and kept the current page indicator.
   **Use:** Made pagination more compact.

12. **Exact prompt:** "why priority has this icon" and "i hover it but nothing appear?" (with a screenshot).
   **Relevant output:** Codex replaced the browser tooltip with a visible explanation on hover, keyboard focus, or click.
   **Use:** Made the priority explanation easier to discover.

13. **Exact prompt:** "you miss border line between cards and + New order button" (with a screenshot).
   **Relevant output:** Codex restored the divider above the summary cards in light and dark themes.
   **Use:** Adjusted the dashboard layout to match the reference.

14. **Exact prompt:** "shall we continue to testing next?" (with the assessment brief attached).
   **Relevant output:** Codex ran the automated tests, production build and dependency audit, then exercised sign-in, order creation and update, filtering, persistence across a database restart, and sign-out over HTTP using a temporary database. All passed; browser interaction and accessibility still need manual verification.
   **Use:** Checked the implementation against the task and identified the remaining browser checks.

15. **Exact prompt:** "yes, all work, but when i click Complete, it supposed to be Done right? like the example" (with screenshots).
   **Relevant output:** Codex updated the Actions column to show Done for completed orders.
   **Use:** Matched the example workflow.

16. **Exact prompt:** "before we submit, could you check wether we already fullfill the criteria :" (followed by the assessment evaluation criteria and GitHub repository link).
   **Relevant output:** Codex reviewed the code, tests, documentation and repository readiness; it corrected documentation and added focused date-validation unit tests.
   **Use:** Addressed gaps identified before submission.

17. **Exact prompts:** "okay, shall we deploy?" and "suugest which one  better for me"; the user then shared a Render onboarding screenshot.
   **Relevant output:** Codex compared hosting options, described Render's free-tier storage limitation, and prepared HTTPS cookie settings, a Render Blueprint and a proxy-cookie test.
   **Use:** Prepared the application for a temporary hosted demo.

18. **Prompt:** The user shared the live Render service status after following the deployment steps.
   **Relevant output:** Codex verified the public page, demo sign-in, authenticated orders endpoint, and sign-out over HTTPS, and added the live demo link to the README.
   **Use:** Made the deployed demo discoverable to reviewers.

19. **Exact prompt:** "then can we make testing based on this data? so it is consistent?"
   **Relevant output:** Codex saved the current seven example orders as optional Render demo seed data, added tests for seeding and restart behavior, and documented the free-hosting reset behavior.
   **Use:** A fresh hosted database can restore a consistent set of sample orders while existing databases are not overwritten.
