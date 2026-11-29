# Contacts application seam (#61)

`modules/contacts/index.ts` exposes listing, detail and note editing. Its injected
store supplies historical aggregates and current-session presence; note policy
(allowed marks, trimming, 2000-character limit, empty removal) belongs to the
application. `server/src/adapters/contacts/sqlite.ts` retains the existing schema
and ingestion behavior, including notes independent of reprocessed sessions.

Production composes one Contacts instance for HTTP and worker IPC. The named
preload methods are `contacts`, `contact`, and `contactNote`; main validates and
authorizes owned top-level windows and the worker repeats request validation.
`client/src/contacts.ts` chooses IPC when available and never retries through
HTTP on failure. Existing contact event history remains owned by the History
adapter; live refresh still uses the transitional shared live feed.

Integration seams shared with other migrations: additive methods/operations in
`shared/application-ipc.ts`, preload and main registration; optional Contacts
dependency and dispatch in the worker application adapter; production composition
in `server/src/main.ts`. Contacts-specific envelopes and validation are separate
files. WorkerRequests transports unknown payloads, whose named handlers validate
them. The desktop fixture adds a main-only worker restart control.

Verification uses the agreed public module + temporary SQLite seam and real
Electron UI with Contact HTTP blocked. The desktop test checks empty listing,
HTTP/IPC note-policy equivalence, navigation, tags, save, worker restart,
not-found, malformed names, and unavailable-worker save errors without fallback.
The SQLite test additionally reprocesses sessions and checks case-insensitive
reads/edits and note clearing. No schema migration is required.
