# Preferences IPC (#57)

`modules/preferences` owns persisted language and Theme preference through its
`read`/`update` interface. `server/src/adapters/preferences.ts` uses the existing
SQLite settings keys and updates application localization before refreshing Live.
The HTTP settings adapter and worker IPC use the same instance.

Integration seams:

- Named `preferences` and `updatePreferences` methods extend the existing request
  broker/preloads. Main and worker validate patches; no generic channel is exposed.
- `startServer` returns `preferences` for both worker composition roots.
- Existing Live `settings` delivery supplies initial state, changes and recovery.
  No second subscription or worker-restart renderer reload is introduced.
- `client/src/preferences.ts` chooses IPC exclusively in Electron. The existing
  serialized pending-choice queue in `lang.tsx` retains newer edits, persists
  pending choices and retries after disconnect; late replies cannot replace a
  newer observed state or pending choice.
- Auto still uses the shared telemetry acquisition and never historical ships.
  Manual preferences do not follow vehicle changes.
- MFD page keys use per-window session storage, seeded from legacy local storage.
  Language refresh can remount localized views without importing another window's
  selected page.

Verification uses real SQLite and sandboxed Electron windows with a utility
worker. The test-only worker can delay a preference reply and supply gRPC vehicle
frames. The navigation scenario supplies an empty transitional HTTP control
catalog; preference persistence, localization, telemetry and live recovery remain
real IPC. The readiness and temporary-profile cleanup from #56 are preserved.
