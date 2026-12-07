# Mockups

Proposed changes to Team Desk, shown on invented data before they go into the app.

## Signal — Instrument v3, the app as a two-channel receiver — MOCKUP, not applied yet (7 Dec 2026)

Stacks on Look v2: `signal/BASE` names `look-v2`, so `build-mockup.py signal` layers
src/ → look-v2/ → signal/. Build with `python mockups/build-mockup.py signal`.

| File | What it is |
|---|---|
| `signal.html` | **The proposal** — Look v2 plus Signal, on invented data. |
| `signal/js/30c-signal.js` | All of Signal: own mark (3 options, live in the notes panel), lens dot field, interference hero, activity scope, channel strips, sync ON AIR + voice trace + sequencer, epic orbit, slip seismograph, channel-change and power-on motion. It wraps existing functions (mountCockpit, renderSync, renderEpicDetail, mountEtaRail, moScan, moPowerOn) instead of editing them. |
| `signal/css/10-signal.css` | Its styles. |
| `signal/NOTES.html` | The notes panel. |

Applying it = applying Look v2 first, then copying `signal/js` and `signal/css` into `src/`.
No data change. Self-test inside the mockup: 197 of 198 (the one miss is the sandbox-only
"can't save" check, as in Look v2), no console errors across every screen, all motion levels.

## Look v2 — Demand Desk's recent look and features — MOCKUP, not applied yet (21 Nov 2026)

Since the source moved into `src/`, a mockup is an **overlay**: `look-v2/` holds the source files
that are new or changed (same names as in `src/`), plus `NOTES.html` for the notes panel.

| File | What it is |
|---|---|
| `look-v2.html` | **The proposal** — the app with the overlay, on invented data. |
| `look-current.html` | The app as it is, on the same data, for comparison. |
| `look-v2/` | The change itself: `js/` and `css/` files to copy into `src/`, then `python build.py`. |
| `build-mockup.py` | `python mockups/build-mockup.py look-v2` rebuilds both pages from `src/` + the overlay. |

Applying it: copy `look-v2/js/*` and `look-v2/css/*` into `src/js/` and `src/css/`, run
`python build.py`, then open `TeamDesk.html?selftest` (198 checks).

## Sync rehaul — approved and APPLIED 12 Nov 2026

| File | What it is |
|---|---|
| `sync-rehaul.html` | The approved mockup — kept as a record of what was signed off. |
| `sync-current.html` | The app as it was before, on the same data. |
| `sync-rehaul.patch.py` | The change itself — applied to `TeamDesk.html`; running it again fails safely (every replacement must land exactly once). |
| `mockdata.js` | The invented sample data (no real names, tickets or numbers; dates relative to today). Still useful for trying the app. |
| `build.py` | Built both pages from the app *before* the rehaul. To rebuild them, run it against that version: `git show 1e856f9:TeamDesk.html`. |

The two `.html` pages can be deleted now that the change is in the app; git history keeps them.

Both pages are sandboxed: they keep their browser storage under their own names
(`tdmockup.*`) and never write to a file, so opening them cannot touch real data.
