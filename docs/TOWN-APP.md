# Town app: how it works and how to change it

Written for whoever changes the town features: the GM, or the GM's Claude. Read `CLAUDE.md` first for the whole project; this file goes deeper on the town part.

## The short version
- The town app (https://halburka13.github.io/dnd-sheet/town/) and the character app's **Town tab** are **the same code**, in the root `index.html`.
- `town/index.html` is **generated**. Never edit it. Edit `index.html`, then run `python build-town.py` (it sets `window.APP_MODE="town"`, rewrites asset paths to `../` and renames the title).
- In code, `TOWN_ONLY` is true inside the town app. It hides the character tabs (only Town, Sounds and Sync), and the town app only syncs towns.
- Towns live in Supabase table `towns` (one row per town, the whole town is one JSON document in `data`). Members get access through `town_members`.
- After any change: run the tests page (`/tests/`), look at `/` (Town tab) and `/town/` in a browser, then commit both `index.html` and `town/index.html`.

## The town document (`towns.data`)
Defaults are in `BLANK_TOWN` in `index.html`. A loaded town is passed through `fillTown()`, which fills missing fields from `BLANK_TOWN`, so **adding a field with a default there is enough for old towns**.

| Field | Shape | Used for |
|---|---|---|
| `v` | number | schema version (1) |
| `updatedAt` | epoch ms | set on every local save; decides which side wins a conflict |
| `name` | string | town name (Evermore) |
| `turn` | number | current town turn, +1 on End turn |
| `treasury` | number (gp) | money; **merged by adding both devices’ changes** |
| `income` | `[{name, amt}]` | per-turn income lines |
| `expenses` | `[{name, amt}]` | per-turn expense lines |
| `stats` | `[{name, val}]` | anything the GM tracks (population, morale…) with −/+ buttons |
| `projects` | `[{name, cost, status: Planned\|Building\|Done, income}]` | buildings; “Pay … and start” takes `cost` from the treasury; `income` is added per turn once `Done` |
| `log` | `[{turn, text, amt}]` | the chronicle (max 300); **merged as a union of both sides** |
| `initiative` | `[{name, init}]` | shared initiative order; players are added by Start combat in the character app |
| `events` | `[{text}]` | random event table; “Roll an event” picks one and writes it in the chronicle |

## Where the code is (search for these names in `index.html`)
- **Rendering:** `renderTown()` (all town cards), `renderTownBar()` (town picker, New town, Share, Open town app), `townNet()` and `buildingIncome()` (per-turn money).
- **Buttons:** one delegated click handler (`document.addEventListener("click", …)`), `switch(a)` on `data-a`. Town actions: `endTurn` / `confirmTurn`, `townTx` / `saveTx`, `statAdj`, `fund`, `logNote`, `initAdd` / `initDel` / `initClear(Yes)`, `eventRoll`, `townShare`, `newTown` / `saveNewTown`, and the generic `add` / `del` / `confirmDel` with `data-k="town.<array>"`.
- **New rows:** the `add` action looks up a blank row by key (`"town.income"`, `"town.projects"`, …). Add your key there when you add a new list.
- **Typing into fields:** inputs with `data-b="town.<path>"` are saved by the `input` handler through `setP()`. `town.` paths point at the active town `T`.
- **Chronicle:** always write with `addTownLog(text, amt)`.
- **Header in the town app:** the `TOWN_ONLY` branch of `renderHeader()`.
- **Sharing:** `shareModal()`, `addMember()`, `removeMember()`, `loadMembers()`; roles from `townRole(id)` (`owner` / `editor` / `viewer`).

## Recipe: add a town feature
1. **Data:** add the field with a sensible default to `BLANK_TOWN`. No migration is needed for a new field. If you ever change the shape of an existing field, convert old towns in `fillTown()` (bump `v` and convert when `v` is older), since towns have no `migrate()` of their own.
2. **Screen:** add a card (or a few lines) in `renderTown()`. Reuse the existing classes (`card`, `btn`, `btn sm`, `in`, `money`, `stats`, `chips`) so light and dark themes work. Tap targets at least 36–44 px, `aria-label` on icon-only buttons.
3. **Buttons:** give each button `data-a="yourAction"` (and `data-i` / `data-k` if needed) and add a `case "yourAction":` to the click handler. Change `T`, then call `save(); render();`.
4. **Money changes:** change `T.treasury` and record it with `addTownLog()`, so it shows in the chronicle and syncs correctly.
5. **Destructive actions** (clear, remove, reset) go through a confirm modal, like `initClear`.
6. **Tests:** add checks to `tests/index.html` (the town section near the end shows how: it creates a town with `newTown()` and checks `townNet()`).
7. **Build and check:** `python build-town.py`, then run the local server and check (see below).
8. **Commit** `index.html`, `town/index.html` and the test file together.

## Soundboard (Sounds tab)
- All of it is in **`town/sounds.js`**, which is written by hand (only `town/index.html` is generated). `index.html` just calls `Soundboard.render()` for the tab and `Soundboard.mini()` for the “♪ … ■” button in the header, and holds the `.snd-*` styles. The character app doesn’t load it.
- **Built-in music and effects are generated in code** (`MUSIC` and `EFFECTS`), so there are no audio files and no licences. A scene is rendered once, in 4-second pieces, into a seamless loop, then played as a looping buffer.
- **New effect:** add a line to `FX` (id, name, emoji) and a `[length, k => …]` entry to `EFFECTS`. **New scene:** the same with `SCENES` and `MUSIC`. The instruments are `tone`, `noise`, `pluck`, `drum`, `bell`, `choir` and `bed`.
- **The GM’s own files** are in IndexedDB (`dnd-sounds`) on that device. They don’t sync and aren’t in backups. Never commit copyrighted music to this public repo.
- **YouTube links** (`track.yt = {v, list}`) play through YouTube’s official IFrame player, whose script is loaded from youtube.com the first time a link is played (the one exception to “no external scripts”). YouTube’s terms: keep the player visible and at least 200×200, and don’t extract or save its audio. The player lives in `#sndDock`, outside `#main`, so re-rendering doesn’t restart it.
- Buttons use `data-snd="…"`, handled in `sounds.js`, not the app’s `data-a` switch. Re-rendering the page never interrupts the music; reloading it does.
- `/tests/` renders every built-in sound and checks it is audible, doesn’t clip and loops cleanly. Listen to it yourself too.
- If you change `sounds.js`, bump `CACHE` in `town/sw.js`, so the page and the script update together.

## Sync rules that matter for town features
Each device keeps its own copy and merges with the server copy field by field (`merge3()`):
- Two devices changing **different** fields: both changes are kept.
- The **same** field: the most recently edited device wins (`updatedAt`).
- **Exceptions:** `treasury` adds up both devices’ changes; `log` keeps entries from both.
- **Arrays are one value.** If two people edit the same list (for example `initiative`) at the same time, the newer edit replaces the other. Fine for this table, but don’t store anything in a list that two people are likely to edit at the very same moment if losing one edit would hurt. Money belongs in `treasury`, not in a list.
- **Deleting a field never syncs** (a missing field is treated as “keep the other side”). To clear something, set it to `null` or an empty array.
- Viewers (“View only” share) can’t write: their edits are discarded and replaced by the server copy at the next sync.

## Testing locally
```
python -m http.server 8765
```
Run that in the repo folder, then open:
- http://localhost:8765/tests/ — all checks must pass. It runs the app in test mode (`?test=1`): separate storage, no sync, nothing touches real data.
- http://localhost:8765/town/ and http://localhost:8765/ (Town tab) — click through your change. Without signing in, the app works fully offline on local data.

The app has a service worker. On localhost it can serve an old copy after you edit: in the browser’s DevTools → Application → Service workers, click **Unregister** (or use a private window) before reloading.

## Database
- Schema, policies and triggers: `supabase-setup.sql`. Town features don’t need schema changes: everything is in the `data` JSON.
- Only the owner (the player) has access to the Supabase dashboard. If a feature truly needs a schema change, write the SQL in the pull request and ask the owner to apply it.

## Deploying
The site is GitHub Pages from `main`. Devices pick up a new version on their next launch (they show a “New version ready” button). Bump `CACHE` in `sw.js` and `town/sw.js` only if you change the service worker itself.
