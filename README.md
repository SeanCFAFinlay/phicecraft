# PHormation — Hockey Drill Designer

Design, animate and review hockey drills on a full-size NHL rink. Local-first:
no account, no server, and it keeps working offline.

The mechanics runtime compiles authored routes and puck actions into
deterministic skater, possession, pass/reception, loose-puck and shooting
frames. See [docs/MECHANICS_BASELINE.md](docs/MECHANICS_BASELINE.md) for the
runtime contract and diagnostics workflow.

---

## Quick start

```bash
npm ci            # install
npm run dev       # development server on :3000
npm run build     # production build
npm run preview   # serve the production build
```

### Checks

```bash
npm run typecheck        # tsc --noEmit
npm run lint             # eslint, zero warnings allowed
npm run test             # unit and component tests
npm run test:watch       # the same, in watch mode
npm run test:coverage    # with the coverage gates
npm run test:e2e         # Playwright: flows, mobile, viewports, axe, performance
npm run test:visual      # Playwright screenshot comparison (see note below)
npm run check:budgets    # asset and bundle budgets (run after a build)
npm run assets:optimize  # regenerate runtime images from assets-src/
```

`npm run test:e2e` needs a browser once: `npx playwright install --with-deps chromium`.

---

## Using it

### Faceoff to finish demonstration

Open **Add > Watch 3D demo** for an eight-second teaching sequence: a faceoff
pickup, two passes received in stride, and a shot with a planned goalie save.
It uses three attackers, a faceoff partner and a goalie. **Edit demo** loads
the same editable routes and actions. Replacing an existing play asks first.

The replay preloads its models, frames the action, hides drawing guides and
explains the current possession, pass or shot. Use Play/Pause, speed, Reset
and the expanded timeline to review it. Poses are sampled from the playhead,
so jumping backward produces the same pose as forward playback. Delayed
skating starts survive saving and importing the play.

The models include distinct stride, glide, turn, stop, pass, shot, receive,
recovery and goalie clips. These are authored procedural animations, not
motion capture. The faceoff win and save are teaching scenarios, not predicted
competitive outcomes. Performance measurements and visual checks are described
in [the demonstration verification notes](docs/showcase-demo.md).

### Quick drill commands

Open **Add** in the player builder. The first section offers **Centre faceoff**,
**Zone faceoff**, **Corner setup**, **5v4 power play**, **4v5 penalty kill**,
**1v1 battle**, **2v2 battle** and **Dump-in**. Choose the rink end and board side
for any zone faceoff, corner, battle or dump-in. Special-team counts exclude
goalies; Home is your team. Named on-ice players are reused where possible.

Battles include editable approach routes to a loose puck. Dump-ins include
the puck action, chase and retrieval routes. The coach still chooses the
recovery and next action; a battle winner is not predetermined. Setups open
in the flat editing view and can be rehearsed in 3D. Replacing existing routes
or puck actions asks first, and **Undo** restores the previous setup.

### Planning a season

Open **Practice plans**:

- **Calendar** shows every dated practice by month. Pick a day to start a
  practice there, or copy the open plan onto it for up to 30 weeks in a row.
  **Save for my phone calendar** downloads an `.ics` file for Google, Apple or
  Outlook.
- **Share link** sends the whole practice inside the link. Whoever opens it can
  read the plan, watch each drill and print it without an account, and can save
  a copy. Private notes are left out.
- **Video link** (under **Edit** on a block, or in a library drill's details)
  attaches a YouTube or other web video. It opens in a new tab.
- Marking a drill complete or modified in **Run practice** records it, so plans
  and library drills show when each drill was last run and how often.

**More > Lineup** builds lines, pairs, goalies and special teams from a saved
roster, takes absent players off every line, and prints the sheet.

**Share > Team sync** saves plays, practices, teams, lineups, history, video
links and stars to one file. Opening it on another device merges: nothing there
is taken away, and a practice on both keeps the copy edited last.

### Coach workspace

Open **Coach workspace** from the top bar or **More**. Three sections keep the
workflow short:

- **Explain:** add the teaching objective and cues, rehearse the sequence, jump
  to an action, or download a plain-text coaching brief. **3D replay** opens the
  animated rink. Explanations use the authored routes, timing, possession and
  simulation results. Coach-selected outcomes are labelled as scenarios, not
  predictions of match results.
- **Teams:** name your teams, set jersey colours and assign real player names,
  numbers and positions. Import a full roster using CSV columns `name,number,role`
  (roles: C, LW, RW, D, F, G), save the team on this device, and choose roster
  players for the existing rink positions. Press **Apply** on each edited player.
  Download a CSV backup to move the full roster between devices. The current
  on-ice lineup travels with saved plays and play exports.
- **Import:** attach a PNG/JPG/WebP photo or scan (up to 10 MB). Close the panel
  to keep it beside the rink, or choose **Overlay to trace** and **Align sketch**.
  Recreate players, routes and puck actions using the existing drawing controls.
  Photo recognition and automatic conversion into playable actions are not
  implemented. JSON play files still import through the review screen.

The 3D view shows team names, the current carrier, named player labels and a
gold possession ring. **Side**, **Net** and **Top** select camera angles. It is
a coaching replay, not a directly controllable hockey game. Notes, title edits
and route edits no longer rebuild the animated player models; lower quality
tiers also reduce the 3D pixel resolution.

Players use shaped protective equipment, helmet details and skate blades on
the existing animated skeletons. Softer arena lighting, matte ice and open
goal netting keep the rink legible. Camera presets fit the perspective view,
including the near boards, on desktop and phone. These are improved stylized
models; photorealistic likenesses and motion-captured skating are not included.

To regenerate the runtime player models from the original first-party Blender
sources, run `blender --background --factory-startup --python scripts/refine-hockey-models.py`.
Add `-- --preview` to render close-ups in `output/playwright/models/`.

### On a phone

The shell is mobile-first. Five controls are always one tap away:

There are only three verbs — **Move**, **Pass**, **Skate** — plus Add and Play:

| Control | What it does |
| --- | --- |
| **Move** | Tap to select, drag to author. This is where you are most of the time. |
| **Pass** | Arms a pass from whoever has the puck. Then tap the receiver. |
| **Skate** | Draws a route for the selected player. Then drag them. |
| **Add** | Opens Home / Away / Goalie / Coach, then tap empty ice to place. |
| **Play** | Runs the drill. |

Only **Move** is a mode. Pass and Skate arm one action and are then finished,
so neither can leave you stuck in a state you cannot see.

There is no Shoot button and no Erase tool. A play always ends with a shot and
that shot is worked out for you (below); deleting is done from the selection
chip and from Details, where you can see what you are about to remove.

Everything else lives in a sheet: the menu (top-left), More (top-right), the
expanded playback controls (the ⤢ on the transport), and the details of whatever
is selected.

Tapping a player **selects** it and shows a compact chip with **Move**,
**Details** and **Delete**. It does not throw a panel over the rink — Details
does that, and so does tapping the same player a second time.

Whenever an action is waiting for you, a chip at the top of the rink says which
player it is for, what to do next, and offers **Cancel**. Escape cancels it too.

### Passing and shooting

**Pass** is in the dock and always acts on whoever is carrying. Tap it, and
every teammate who could take the pass is ringed, with the line they are
skating lit up beside them — a point on that line is a target too, which is how
you pass to where a player is going to be rather than where they are standing.
Opponents dim, and are never a pass target.

The ring colour is the app's prediction of the catch: **green** they are there
for it, **amber** they have to keep skating to meet it or it only just arrives
in time, **red** they cannot get there at all.

If you tap and miss, nothing is cancelled — Pass stays armed and tells you what
to do. There is no limit on how many passes a drill can hold.

**Shoot** is on the selection chip when the selected player has the puck. It
takes effect immediately: a team attacks exactly one net, so there is nothing
to aim. You rarely need it, because of the finishing shot below.

Whoever has the puck wears a **gold ring**. The puck itself is a small dark
disc at their blade — it looks like a puck, so the ring is what answers "who
has it" from across the rink.

### How a drill ends

**A drill is not required to end with a shot.** Possession games, passing
warm-ups, races, stickhandling stations, breakouts that finish at the blue line
and small-area games with no goalie all end some other way.

Choose from **More → How this drill ends**:

| Finish | What it means |
| --- | --- |
| **No set finish** | The drill ends when the sequence does. This is the default. |
| **Finish with a shot** | Whoever ends up with the puck shoots, worked out for you. Add a pass and the shot follows the new receiver; delete one and it moves back. |
| **Finish on zone entry** | Breakouts and rushes that end at the line. |
| **Finish on possession** | Battles and small-area games. |
| **Loop** | Continuous patterns that run back to the start. |
| **Stop after the sequence** | Races and timed stations. |

Only *Finish with a shot* creates a puck action. The rest record what you
intend. A shot you make yourself is always left alone.

Each pass hands the selection to the receiver, so a chain is a tap of Pass and
a tap on each target rather than a hunt for the new carrier every time.

### Authoring

| Gesture | Result |
| --- | --- |
| Drag any player | Draws their skating route |
| Drag the puck carrier onto a teammate | A pass |
| Drag the puck carrier toward a net | A shot, starting from their final route position |
| Drag from a point on a route | Releases the puck at that moment in the drill |
| Tap **Move**, then tap the ice | Puts that player where you tapped |
| Tap **Move**, then drag the player | Repositions with no hold first |
| Tap **Skate**, then drag the player | Draws their route — works for the carrier too |
| Drag a handle on a selected line | Reshapes it, one point at a time |
| Tap a **+** between two handles | Adds a point there |
| Tap a handle a second time | Removes that point |
| Hold a player for 0.7 s | Repositions them (the same as pressing **Move**) |
| Pinch, or scroll | Zoom |
| Drag empty ice | Pan the rink, or orbit it in the 3D view |

### Adjusting a line afterwards

Selecting a route or a puck line puts a gold handle on each of its editable
points, with a **+** between neighbours. Drag a handle to move that one point;
the rest of the line stays where you put it. Both kinds of line can be
**Curved** (a spline that bends smoothly through every point) or **Straight**
(sharp corners), from the shape control in Details.

A drawn route is reduced to around ten editable points rather than the hundreds
of raw pointer samples, so there is something to grab.

Bending a puck line is not decoration: **the puck flies the line you drew**. A
longer line therefore takes longer to arrive, and the flight window widens in
proportion so the authored puck speed is preserved. The event details report how
far the puck actually travels.

An ordinary pass goes to a **teammate**. Dragging onto an opponent is not a pass
and is refused with an explanation, on every path — tap, drag, retarget and
dump conversion alike.

### Keyboard

| Key | Action |
| --- | --- |
| `Escape` | Cancel the pending action, or close the topmost panel |
| `Space` | Play / pause, unless you are typing |
| `Ctrl`/`⌘` + `Z` | Undo (add `Shift`, or use `Ctrl`+`Y`, to redo) |
| `Ctrl`/`⌘` + `S` | Save |
| `P` | Pass from whoever has the puck |
| `S` | Shoot from whoever has the puck |
| `R` | Draw a route for the selected player |
| `Enter` | Open the details of the current selection |
| `Tab` | Move through the controls; focus is trapped inside an open sheet or dialog |

---

## Saving and recovery

Your drills live in IndexedDB on this device. The top strip always states which
of these is true:

| Status | Meaning |
| --- | --- |
| **Saved** | Everything on screen is durable. |
| **Unsaved changes** | An edit is pending; auto-save writes it after a second of quiet. |
| **Saving…** | A write is in flight. |
| **Save failed** | It did **not** save. Stays on screen with **Retry** and **Export** until you resolve it. |

Nothing is reported as saved until the database has confirmed it, and no visible
document is replaced until its replacement is durable — so a failed *Save as a
new play* leaves you editing the original, and a failed delete leaves the play
exactly where it was.

**If something cannot be read** — a corrupt record, a broken import, a play you
deliberately replaced — the original value is kept verbatim. Menu → **Download
recovery data** writes all of it to a JSON file.

**If the app crashes**, the error screen offers to export the drill you were
working on before anything else, because that copy may only exist in the tab.
*Reset interface state* clears interface preferences only and never touches your
saved plays.

Drills from an older version of PHormation (formerly PhiceCraft) are migrated automatically on first
run, in one transaction, and read back before the migration is marked complete.
The old `localStorage` data is left in place as a backup.

---

## Importing and exporting

**Export all plays (JSON)** flushes your current work first. If that flush
fails, you are asked explicitly whether to export the unsaved revision anyway;
choosing to do so labels the file, and its name, as containing unsaved work.

**Import from a file** shows a preview before writing anything. Every entry
defaults to **Import as a copy**: a drill from a file gets a fresh identity, and
its players, coaches, routes and events are all re-identified so it can never
collide with your library.

If a file shares an ID with one of your plays, the preview names your local play
and offers **Replace matching drill**. Replacement only happens when you choose
it, and a recovery copy of your version is kept either way.

Files are bounded: 10 MiB, 100 drills per import, 200 players, 500 routes and
1,000 events per drill, 5,000 points per route, 50 bend points per puck line. Anything that fails is reported
per entry and kept for recovery — the rest of the file still imports.

---

## Architecture

```
src/
├── camera/       CameraStore and the fit/zoom maths
├── canvas/       Canvas rendering (rink, players, paths, coaches)
├── commands/     THE single authoring path every view calls
├── components/   React UI: shell, sheets, inspectors, a11y primitives
├── core/         Types, constants, the state reducer
├── editor/       Input state machine, generated instructions, validation cache
├── engine/       Hockey rules: puck, playback, drill, validation
├── fixtures/     Example drills
├── persistence/  IndexedDB repository, import/export, migration, recovery
├── playback/     Frame store and the requestAnimationFrame clock
├── sim/          The deterministic simulation
├── ui/           Dialog controller, announcer, responsive, download
└── utils/        Geometry and IDs
```

**Who owns what.** The reducer owns the persisted drill and the low-frequency
editor session. The camera and the playback frame live in external stores read
through `useSyncExternalStore`, because they change on every pointer move and
every animation frame respectively. Pointer state lives outside React entirely.
Nothing that changes 60 times a second is allowed to republish application
state.

**One command path.** Views never implement hockey rules or persistence
transitions. They call `src/commands`, which owns validation, undo boundaries,
persistence status, cancellation, feedback and the exact wording of every
destructive confirmation.

**Two canvas layers.** A static rink that repaints only when the camera,
viewport or quality changes, and a dynamic game layer for everything that moves.
The rink is not repainted during camera-stable playback.

**Playback is a pure function of `(drill, progress)`.** The clock advances one
number; positions, the puck and fired events are re-derived. Nothing in playback
writes to the drill, which is what makes scrubbing backwards work and stops an
interrupted playback from persisting an animation frame as real state.

---

## Testing

```bash
npm run test:coverage   # 641 unit and component tests, with gates
npm run test:e2e        # 113 end-to-end tests across 7 viewports
npm run test:visual     # 36 screenshot comparisons
```

Coverage gates: 90 % lines and branches for `src/persistence`, 90 / 85 for
`src/commands`, 80 % lines overall for the included modules.

The end-to-end suite covers the required flows — persistence across a reload,
route semantics through a copy, ID-less and colliding imports, cross-team pass
rejection, pinch-release safety, every Play surface, the separate clears,
keyboard navigation with focus restoration, review completion — plus a viewport
matrix, axe on every dialog surface, and the performance assertions.

> **Visual tests are not run by CI.** Playwright screenshot baselines are
> per-platform bitmaps, and this repository carries the ones generated on
> Windows. Run `npm run test:visual` on that platform; after an intentional
> design change, `npm run test:visual:update`.

---

## Assets

Source artwork lives in `assets-src/`, outside `public/`, so it is never copied
into a production build. `npm run assets:optimize` regenerates the committed
runtime images with `sharp`; the outputs are committed, so a normal build does
not need it.

`npm run check:budgets` fails the build if runtime images exceed 1 MiB, the logo
exceeds 50 KiB, source-only artwork appears under `public/`, source maps are
present in `dist/`, or the bundle grows more than 15 % past the recorded
baseline.

Production source maps are off by default. Build with
`PHICECRAFT_SOURCEMAP=true npm run build` when you need them.

---

## Supported browsers

Chrome, Edge, Firefox and Safari, current and previous major versions, on
desktop, iOS and Android. The app needs IndexedDB, Canvas 2D, `ResizeObserver`,
`structuredClone` and WebP; if IndexedDB is unavailable it says so and keeps
export working rather than pretending to save.

Browser zoom is enabled. Safe-area insets are respected on notched devices.
`prefers-reduced-motion` is honoured throughout.

---

## Tech stack

React 18 · TypeScript · Vite · Tailwind CSS · Canvas 2D · IndexedDB (`idb`) ·
`zod` · Vitest · Playwright

## License

MIT
