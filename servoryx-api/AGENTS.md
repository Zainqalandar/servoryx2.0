# Servoryx API rules

The root `AGENTS.md` also applies. Read `documentation/implementation/02-database-plan.md` from the repository root for the schema and authorization baseline.

- Keep `src/app.ts` importable without opening a port. `src/server.ts` owns HTTP startup, Socket.IO attachment and shutdown. Start accepting requests only after configuration/database validation.
- Target `/api/v1` for new application endpoints. Preserve existing `/api/test`, `/api-docs` and `/api-docs.json` unless the requested phase deliberately revises their contract.
- Use the planned `src/modules/<feature>/` structure: schemas, DTO validation, repository, service, controller and routes as needed. Shared middleware/utilities belong in `src/shared/`; integrations in `src/integrations/`.
- Validate body, query, route parameters, unknown input fields and upload limits. Whitelist update fields; do not pass raw user objects into Mongoose filters or updates.
- Return explicit public/private DTOs. Never serialize credentials, token hashes, hidden moderation fields or raw Mongoose documents directly.
- Load a target and resolve its real parent scope before checking access. Filter lists, counts, aggregates, attachments and notifications as carefully as individual records.
- Invitation acceptance must verify intended email, account-role compatibility, pending status and expiry, then atomically activate membership/grants and consume the invitation. Hash tokens; do not log them.
- Declare explicit MongoDB collection names and database unique indexes. Mongoose `unique` is an index declaration, not application validation. Handle duplicate-key races deliberately.
- Use Decimal128 storage and decimal-string DTOs for money. Do not compare or calculate prices with binary floating-point arithmetic.
- Transactions must use one session consistently and sequential operations. Never send external network requests, socket updates or push notifications inside transaction callbacks.
- Idempotent retries must compare a canonical payload fingerprint and recover the saved result after concurrent duplicate-key races.
- Pending-event processing needs atomic claiming, retry/backoff and idempotent recipient records. A restarted worker must recover an expired claim.
- Restricted Cloudinary delivery must actually restrict originals and derivatives. An unguessable public URL is not access control.
- Keep JWT access expiry, refresh rotation/replay checks, account-status checks, rate limits, request IDs and redacted logging coherent. The current all-purpose 503-on-error heuristic must be replaced in the API foundation phase.
- Use Node's existing test runner with Supertest and `MongoMemoryReplSet` for meaningful API/transaction tests. Do not execute tests against `servoryx_local` or a production database.
- Keep OpenAPI examples, security schemes, errors, scopes and pagination accurate. Existing test/seed scripts currently reference missing files; fix them only in their implementation phases and do not report them as usable beforehand.
