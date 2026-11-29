# Controls cancellation (#66)

## Reachability checked before removal

Commit `fdbc9daa67723182b37ddbd250e72d5c7dfe026a` (#49) deliberately
removed the mode picker/search entry points and normalized every stored
`cg-mandos` mode to `nave`. There is no remaining mode setter. The existing
`mandos-extra.spec.ts` scenarios confirm that Combat, Mining, Salvage and
Social preferences open Ship and persist as Ship. The global Combat section
is a separate view, not the retired Controls mode.

Consequently the old mode catalogue, heroes, dock, emergency sheet and
CombatControls composition are unreachable. Their private MFD pages/startup/
shortcuts and fallback Energy page have been removed. Ship's action pads,
label normalization, guarded `CoveredAction`, observation scope and styles
remain in use. CSS is not redesigned by this prefactor.

## Window-local owner

`client/src/controls/cancellation.tsx` owns cancellation subscriptions and the
window blur listener. Local Flight/MFD/secondary navigation cancels all pads
and closes emergency covers. Changes to the log session, **log ship name**,
game focus or sending availability cancel pads while preserving covers,
matching the previous behavior. The active telemetry vehicle is deliberately
not a cancellation context.

Pad removal/global section navigation releases held input and invalidates
pending feedback. Pointer release/cancellation and keyboard focus loss end
their own hold/arming interaction. Late responses cannot publish feedback
into a newer interaction; queued release still follows a pending down.
Transport delivery ordering and timeout are unchanged.

Cancellation does not own Flight or MFD selection. Those components retain
their own page/subpage state, without cross-column remount keys. Native page
changes may still replace that page's controls.

## Verification

The agreed seam is observable Controls behavior in Playwright with simulated
game/API boundaries. `controls-cancellation.spec.ts` adds log/session context,
telemetry-only identity and late tap/hold completion scenarios. Both late
feedback cases were observed failing before their generation guards.
Existing Mandos/Ship/MFD suites cover holds, arming, covers, independent
navigation, send ordering and legacy preferences.

Architecture checks classify the cancellation owner and changed presentation
as migrated, rejecting Node/Electron/server bypasses and dependency cycles.
This ticket does not migrate Controls transport. Integrated evidence,
published-HEAD Checks and physical/game verification belong to integration.
