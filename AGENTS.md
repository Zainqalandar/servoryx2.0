# Servoryx — instructions for AI contributors

## Start here

Servoryx is a multi-company Plumbing and Electrical marketplace. Read these files before implementing a phase:

1. `documentation/implementation/README.md`
2. `documentation/implementation/PROGRESS.md`
3. `documentation/implementation/01-master-plan.md`
4. The selected prompt in `documentation/implementation/05-step-by-step-prompts.md`
5. The relevant database, design and dependency plans and the nearer `AGENTS.md`.

The user's current instructions take precedence. Chapters 1–3 define the business baseline; the implementation plan records the user's Android **and iOS** extension and the TypeScript implementation. Do not silently rewrite the academic chapters or expand the product scope.

## Work one requested phase at a time

- A planning request authorizes planning files, not feature implementation or dependency installation. A selected implementation prompt authorizes its required code, configuration, dependency installation and checks.
- Finish the selected phase end to end, including dependencies, native configuration, API documentation, meaningful verification and a progress update. Do not automatically start the next numbered phase.
- Inspect actual code and the working tree before changing anything. Preserve staged and unstaged user changes. Never reset the repository, replace the scaffold, delete the existing database, or run destructive cleanup to make a check pass.
- Resolve routine implementation decisions yourself within the approved scope. Ask only when missing information prevents a safe or correct result. Continue independent work while waiting.
- If a prerequisite is incomplete, complete the necessary prerequisite work within the requested outcome and record it; explain any material change in scope.
- Do not invent a passing build, working integration, installed tool, screenshot or completed phase. Distinguish implemented, checked, and blocked platform verification.

## Product rules

- Four account roles: `CUSTOMER`, `OWNER`, `MANAGER`, `ADMIN`. Customer and Owner may self-register. Manager access comes from an Owner invitation. Admin accounts are provisioned through a controlled server-side process.
- One company has at most one `PLUMBING` and one `ELECTRICAL` business. Branches and services belong to a business. `BranchService` enables a catalogue service at a branch and optionally overrides its price.
- Derive tenant and parent IDs on the server. Validate every reference against company, business and branch relationships.
- Owner controls company profile, branch creation, invitations and grants. A Manager needs an active membership and an explicit action at an allowed business/branch scope. Branch access never implies shared catalogue editing or full-business analytics.
- Discovery and new inquiries require a verified, active company and active business, branch, service and enabled branch-service. Preserve old inquiry history when offerings are deactivated.
- An inquiry always identifies one customer and one branch-service. Its first text is required. Save inquiry, first message and pending event atomically.
- Stable request keys deduplicate inquiries and messages. The same key with different content must fail. Persist before emitting a socket event or sending push.
- One review per inquiry. Ratings use eligible individual reviews, never averages of branch averages. No eligible reviews means unrated.
- Products are informational. Quotations are discussion messages. Booking, checkout, payments, employee accounts, scheduling, job assignment and tracking are outside this release.
- Admin access to private conversation content requires a related report and a bounded moderation context.

## Engineering rules

- Extend `servoryx-api` and `servoryx-mobile`; keep the existing React Native Community CLI native projects. Use TypeScript, npm and each project's existing lockfile.
- Check current official documentation and peer/native compatibility before adding a dependency. Install it in the correct project and commit the resulting manifest/lockfile changes when a commit is requested. Never use `--force` or `--legacy-peer-deps` to conceal an incompatibility.
- Keep controllers thin, business rules in services, database access scoped, and provider SDKs behind adapters. Do not build microservices or introduce Redis, Expo or another state framework without a concrete need.
- Every client-server change must update the OpenAPI contract and its consumer. Use explicit DTOs, runtime validation, stable error codes, bounded pagination, UTC timestamps and decimal-string money.
- A hidden button is not authorization. Recheck account status, ownership/membership, action and target on REST requests, socket subscriptions, events and private media requests.
- Never print `.env`, credentials, password hashes, refresh/invite tokens, private messages or documents. Keep secrets on the server or OS secure storage. Mobile environment variables are public configuration.
- Use transaction-capable MongoDB for atomic workflows. Preserve the existing `items` collection and local volume. Test databases must be isolated and disposable.
- Do not add production mock data, fake success handlers or permanent TODO implementations. Explicit UI development fixtures must stay separate from real data sources.

## Mobile quality

- During implementation, do not open, edit, create or save `.pen` files. Apply UI changes directly in React Native using the shared design guidance. This rule takes precedence over any Pen.dev step in the phase prompts or implementation plans.
- Follow `03-mobile-design.md`: shared tokens, reusable controls, clear spacing, strong type hierarchy, restrained motion, useful imagery and professional role-specific screens.
- Implement loading, empty, error, retry, unavailable and permission-changed states. Respect safe areas, keyboard, large text, reduced motion and native back gestures.
- Keep server data in TanStack Query, local UI/session metadata in the selected local state store, and credentials in secure storage. Clear scoped caches and subscriptions on logout, account/scope changes and revocation.
- Support Android and iOS in source and configuration. iOS builds/signing require macOS/Xcode; report unrun checks honestly. Do not call iOS verified on the basis of Android or TypeScript checks.

## Verification and handoff

- Run checks appropriate to the changed behavior. Prioritize tenant isolation, grants, transaction rollback, retry races, private media, invitation replay and rating correctness. Avoid tests that merely restate implementation details.
- Keep API examples, Postman collection, setup notes and dependency decisions current as their features are implemented.
- Update `PROGRESS.md` with phase status, files/outcomes, exact checks/results, blockers and next prompt. Never mark a phase complete while required work is outstanding.
- Reply in concise Roman Urdu unless the user asks otherwise. Explain what changed, what was verified, remaining platform requirements and the next prompt number.
