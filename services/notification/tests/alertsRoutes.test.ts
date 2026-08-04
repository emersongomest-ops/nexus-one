// Not runnable as written: this service's src/index.ts builds the Fastify app as a
// module-scope side effect (unconditional `await app.listen(...)`, no exported buildApp()
// factory), unlike the other satellites. Every existing test in this directory is therefore
// store-level only (see alerts.test.ts, chat.test.ts, outbox.test.ts) — there is no HTTP-level
// test harness for this service to plug into without refactoring index.ts into an app.ts +
// entrypoint split (out of scope for the alerts feature itself; index.ts has already been
// reverted/rebuilt multiple times this session and is not the place to take on more risk).
//
// The route wiring added for POST/GET /api/v1/alerts, GET /api/v1/alerts/pending, and
// POST /api/v1/alerts/:receiptId/acknowledge in src/index.ts was verified by manual review
// against the already-working chat/presence routes in the same file (identical
// requireActor()/RBAC/reply patterns). The domain logic those routes call into (AlertStore) is
// fully covered by alerts.test.ts.
export {};
