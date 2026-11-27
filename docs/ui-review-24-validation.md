# Archivo — UI review #24

Part of #18. Browser validation on Windows/Chromium, 2026-11-27.

## Implemented design

- Edge uses three adjacent columns: recent sessions, selected session summary, annual review/history. Each region scrolls independently and is keyboard-focusable. Selecting a session leaves the list in place and resets the summary region to its start.
- Copy and year controls stay at the top of their respective cards while scrolling. Native session buttons support Enter/Space and expose selected state.
- Scoped `client/src/views/archivo-edge.css`: operational text 20 px, secondary text/ranks/copyable text at least 18 px, figures 32 px, controls at least 48 px. Long content wraps; statistics use two columns and detail/ranking groups stack locally.
- The existing 60-session request, summary content, annual rankings, year selection, copy text, numeric formatting and semantic colors remain. Outside Edge the traditional vertical composition and return-to-summary behavior remain.
- Loading and failed archive, summary and annual requests have explicit messages; errors offer retry. Request cleanup prevents obsolete responses replacing current selections.
- Manufacturer theme uses existing tokens. No shared shell styles or design guide were edited; these decisions can be consolidated into `client/DESIGN.md` by the coordinator.

## Browser seam and red/green evidence

The full-browser seam was confirmed in #18. Tests use the existing isolated API/live-event fixture boundary; no production testing API.

`client/tests/archive-24.spec.ts` and `archive-24-fixture.ts` cover:

- 60 sessions, long names/builds, large numbers and dated duration data; selection of first/last rows, Space activation, selected state, independent End-key scrolling, copy control remaining available, copyable text at 18 px.
- Annual figures/rankings, changing year, history totals, clipboard content read back from the real Chromium clipboard (Windows line endings normalized).
- Loading, failed archive request/retry, empty list, failed summary and annual review, summary retry.
- Both EN/ES × RSI/Anvil at 2560×720, stress 2048×576 and 1707×480, representative non-Edge 1280×960; focus, control sizes, readable text, region/page overflow and preferences after navigation.

Observed red runs:

1. Before implementation, clicking a session moved the selected row outside the viewport (viewport ratio 0).
2. Loading/error tests failed because original components silently returned null.
3. Stress tests found session table header overflow (2–5 px); wrapping and column minima fixed it.

Green results before integration merge:

- Full UI suite: **50 passed** (`CG_UI_PORT=4324 npm --prefix client run test:ui -- --workers=2`).
- Final scoped checks after header/duration-fixture refinement: **8 passed**.
- Root `npm run typecheck`: passed (server and client).
- Root `npm run build`: passed.

After merging integration tip `84a441b` (Contracts and Combat) into this branch:

- Full UI suite: **62 passed**, including all eight Archive tests.
- Root typecheck and production build: passed.
- Merge commit: `fb4ed63`; implementation commit: `d979dc0`.

The subsequent integration merge `248a207` combined this branch with integration
containing Trade (`3febbf3`); Trade is preserved in that final merge.

## Visual evidence

External artifacts: `C:\Users\Usuario\AppData\Local\Temp\opencode\ui-review-24-evidence\`

- `archive-before-en-rsi.png`
- `archive-after-en-rsi.png`
- `archive-after-es-anvil.png`

Before/after EN/RSI use 2560×720 and the same summary/annual fixture data. The baseline session rows are below the viewport; the final fixture additionally supplies a dated third row. Screenshots were visually reviewed: baseline has tiny secondary text and no visible session selection; the new layout places sessions beside readable summary/annual information. The live clock/session duration naturally differ between captures.

Dependency junctions initially prevented Vite serving fonts. Client dependencies were copied locally, and the baseline/red run and subsequent evidence were recaptured with fonts loading correctly. No dependency files were changed.

Physical Edge reading distance, touch comfort and Windows scaling validation remain for #26; these browser results are not physical certification.
