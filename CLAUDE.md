# CLAUDE.md

## What this is
Two offline-first PWAs for a D&D 5e (2014 rules) campaign, hosted on GitHub Pages from this repo (`halburka13/dnd-sheet`, branch `main`, site root = repo root):

- **Character app**: https://halburka13.github.io/dnd-sheet/ (`index.html`). Multiple characters, plus a Town tab.
- **Town app**: https://halburka13.github.io/dnd-sheet/town/ (`town/index.html`). Town management only, shareable with the GM.

Sync backend: Supabase project **`jxhmfqjrlcwkvunzyuwl`** (Postgres + Auth, email/password, sign-ups disabled; users are created in the dashboard).

## Who you're working with
Two people use Claude on this repo. Work out which one from the session (the git user, or ask once if unclear):
- **The owner / player** (GitHub `halburka13`): a mechanical engineering undergrad, not a web developer. Explain changes in plain language, give exact commands, and say which device steps (tablet, browser) are needed after a deploy. Main device: Samsung Galaxy Tab S10 FE (Android, Chrome). Owner sessions commit and **push straight to `main`** without asking (see Workflow).
- **The GM** (a CENG grad student): usually here to change the **town app**. Read [`docs/TOWN-APP.md`](docs/TOWN-APP.md) before changing town code; the GM's own setup steps are in [`docs/GM-SETUP.md`](docs/GM-SETUP.md). GM sessions **never push to `main`**: work on a branch, run the tests, then push the branch and open a pull request for the owner to merge. Don't change character code or character data in a GM session unless the GM explicitly asks, and say so in the pull request. The GM has no Supabase dashboard access: put any needed SQL in the pull request for the owner.
- Character data lives in Supabase, not in code. `DEFAULT` in `index.html` is only the v1 seed and is used for legacy migration.

## Campaign (what the player has, as of 2026-12-20; the party is level 10)
- **Party:** Galesh (player), a Chronurgy wizard, a dragon-themed circle druid, a shadow monk. Galesh and the kineticist are the same player and are **not played at the same time**.
- **Town:** one shared town, **Evermore** (towns table, owner = the player). The GM gets access with Town → Share (see `docs/GM-SETUP.md`).
- **Galesh Nesta:** Changeling, **Warlock 4** (Hexblade, Pact of the Blade) / **Wizard 6** (Bladesinging), plus spells from a lost Magic Initiate (Sorcerer) item. Proficiency +4, HP 82. Weapons: **hand crossbow** (Hex Warrior, Cha) and a **one-handed warhammer** as pact weapon (Cha). Features include Bladesong (4/long rest), Extra Attack, Training in War and Song, **Crossbow Expert** (Warlock 4 feat: bonus-action hand crossbow shot). Warlock 4's new cantrip and spell are not picked yet.
- **“Unnamed kineticist”** (name still to be chosen): Custom Lineage (darkvision), Folk Hero, **Kineticist 10** from the homebrew below, **Weaver** subclass, **Fire main / Air second / Water third** (Third Gate). Str 12, Dex 20, Con 20, Int 14, Wis 16, Cha 16. HP 113 (rolled), AC 18 (studded leather + Ring of Protection). Feats: **Slasher** (level 1, +1 Dex), **Lucky** (level 8); +2 Dex at level 4. **Ring of Protection** (attuned): +1 AC and +1 all saves (`saveBonus`). Impulse DC 17, impulse attack +9, blasts +9 / 1d8+5, 2 per action. 11 impulses, including Torrent in the Blood and Rising Hurricane from Third Gate.
- **Kineticist homebrew:** class https://homebrewery.naturalcrit.com/share/3F3ghSEF-m5j , impulse list https://homebrewery.naturalcrit.com/share/67acIrX07oMQ (use `/source/` instead of `/share/` to read the raw markdown).
- **GM rulings so far:**
  - A Weaver can learn **any impulse from any of their elements** whenever they gain a new impulse (not only the two level-1 impulses from Second Gate).
  - Impulses **don’t count as spells** for feats and their prerequisites (Elemental Adept, Spell Sniper, War Caster…). They still count as spells for Counterspell, Dispel Magic and Detect Magic, as the homebrew says.
  - Bladesinger Extra Attack: **only one** of the two attacks can be replaced by a cantrip (RAW). The app enforces this.
  - 2014 rules otherwise; all official books allowed, flying races allowed.
- **Open questions for the GM:** does Ash Strider (Air/Fire composite) get the +5 fire Impulse Junction damage (the app currently says no); gold for the kineticist.

## Character data (fields beyond the basics)
- `kin` (kineticist only): `{abil, blastAbil, ilvl, aura, stance, gather, blast:{dice,count,range}, auraNote, impulses:[{name, el, lvl, type: Stance|Basic|Surge|Complex, act, range, dmg, text, c}]}`. Shows the Impulses tab and the Aura button. Surge/Complex = overflow (aura off; locked for the rest of the round in combat).
- Spells may carry damage: `dmg` (at the spell’s own level, e.g. `8d6 fire`, `1d10+5 force ×2 beams`, `+1d8 thunder`), `up` (per slot level above), `hit` (`attack` | `save` | `weapon` | `auto`), `save`, `note`. Spells named “…Smite” become a pending rider (`S.riders`) added to the next melee weapon hit instead of rolling on cast.
- A feature named `Bladesong` enables the Bladesong toggle (`S.bladesong`: AC + Int, speed +10).
- **Derived on every render (`derive()`):** proficiency from total level unless `S.autoProf === false`; attacks with `ab` (ability key) get `bonus`/`dmg` from `dice` + that modifier + `magic`; cantrips with `base` + `grow` (`dice` | `dice-1` | `beams`) + `addMod` get `dmg` by character level; `extraBase`/`extraGrow`/`extraMod`/`extraLabel` give a second roll button on a hit (Booming Blade move damage, Green-Flame Blade second target); `S.kin.ilvl`, `blast.count` and `gather` follow the class table unless `S.kin.autoTable === false`.
- `hd[i].cls` + `hd[i].caster` (`full|half|third|pact|none`): spell slots and pact slots are derived from these unless `S.autoSlots === false`.
- Kineticist impulses with `base`/`up`/`every`/`save` get `dmg` at the current impulse level (+ Con when `kin.junction` matches the element). `IMPULSES` in `index.html` is the full homebrew list (short paraphrases) behind the “Learn impulse” picker, filtered by `kin.elements`; `kin.bonusKnown` adds to impulses known (Second Gate).
- Also on characters: `quests`, `npcs`, `sessions` (Notes tab), `portrait` (256 px JPEG data URL), `agathys` (Armor of Agathys cold damage while its temp HP last). Conditions and exhaustion change d20 rolls automatically (`condMode`).
- `S.marks = {hex, curse}`: the current target is Hexed (+1d6 necrotic per hit) / Cursed (+prof damage, crit on 19–20). `S.effects = [{name, rounds}]` count down on Next turn.
- Town: `projects[].income` is added per turn when the project is Done; `initiative = [{name, init}]` (players are added when they start combat); `events = [{text}]` for the random event roll. Full town document and code map: [`docs/TOWN-APP.md`](docs/TOWN-APP.md).
- `S.saveBonus`: flat bonus to all saving throws from items (Ring/Cloak of Protection).
- `S.combat` = current turn tracker state `{on, round, action, bonus, reaction, move, atk, atkKind, cantripSwap, gather, auraLock, init}`. Past combats are **not** kept (`combats` is set to `null`). `S.rollMode` = `normal|adv|dis`.
- Attack lines (`attacks`) are weapons/blasts only; cantrips are cast from the Spells list. Attack rolls are two-phase: roll to hit, then the player taps Hit or Miss before damage is rolled.
- **Sync caveat:** `merge3` treats a key missing on one side as “keep the other side”, so **deleting a key never syncs**. To clear a field, set it to `null` (or an empty array). Arrays are merged as whole values.
- Editing a character directly in the database is fine (the app merges it), but bump `rev` by 1 and set `data.updatedAt` to the current epoch ms so devices pick it up.

## Architecture (no build step, no framework)
- `index.html` holds all CSS and JS for the character app: render functions per tab return HTML strings, plus one delegated `click` / `input` / `change` handler using `data-a` (action), `data-k`, `data-i` and `data-b` (bind path, e.g. `hp.cur`, `town.treasury`).
- **`town/index.html` is generated.** Never edit it by hand. Edit `index.html`, then run `python build-town.py`, which sets `window.APP_MODE="town"` and rewrites paths to `../`. In code, `TOWN_ONLY` gates town-mode behavior.
- State: `S` = active character doc, `T` = active town doc. `S.town` is a non-enumerable getter returning `T`, so `town.*` bind paths work and town data is never serialized into the character.
- `supabase.js` is a vendored UMD build of supabase-js **2.118.0** (kept local for offline). Don't swap it for a CDN import.
- `sw.js` / `town/sw.js`: app shell is stale-while-revalidate, so devices get a deploy on their **second** launch. The main SW must ignore `/town` paths and only answer navigations for `""` or `index.html` relative to its scope. That was a real bug (v4).

- **`town/sounds.js`** (Sounds tab, town app only) is hand-written, unlike `town/index.html`. Its music is generated in code; see `docs/TOWN-APP.md`. Bump `CACHE` in `town/sw.js` when it changes.

## Local storage and sync
- Keys use namespace `NS` = `dnd2` (character app) or `dndtown` (town app) for app-specific state (`-ids`, `-active`, `-account`, `-sync-time`). **Towns are shared:** both apps store them under `TNS` = `dnd2` (`dnd2-t:<id>`, `dnd2-meta-t:<id>`, id list in `dnd2-town-ids`), and a `storage` event listener reloads a town when the other app changes it, so edits show instantly on the same device. `moveOldTownCopies()` migrates the town app's old `dndtown-t:*` copies once (newer `updatedAt` wins).
- **One sign-in:** both apps use auth storageKey `dnd-sync-auth` (the old `dndtown-auth` is moved over once). supabase-js coordinates pages sharing a storageKey with navigator locks + BroadcastChannel, so refresh tokens don't clash.
- Per doc: `${NS}-c:<id>` / `dnd2-t:<id>` plus the matching `-meta-` key = `{rev, base, pending, owner}`. `${NS}-account` holds the last signed-in uid. If a different user signs in, local docs are wiped.
- Legacy v1 (`dnd-sheet-v1` single sheet) is migrated in `bootLocal()` to character id = user id and town id = user id. The server side was migrated the same way.
- Sync = per-doc **three-way merge** (`merge3(base, local, remote)`). Leaf conflicts resolve to the newer client `updatedAt`. `town.treasury` and `coins.*` add both sides' deltas. `town.log` takes the union.
- Writes are optimistic: `update … eq(id) eq(rev, seen)` writing `rev+1`. 0 rows means a concurrent write (retry) or a viewer without rights (adopt the remote copy).
- `migrate()` upgrades doc schema (`v`). Bump `v` and add a block when the data shape changes, and keep old blocks. Remote docs pass through `migrate()` too.

## Database (see `supabase-setup.sql`, keep it in sync with any migration)
- `characters`: owner-only RLS.
- `towns`: readable by owner and members, updatable by owner and editors. A trigger keeps `owner` immutable.
- `town_members (town_id, user_id, role editor|viewer)`.
- `private.town_access(uuid)`: security definer in a **non-exposed** schema, used by policies to avoid RLS recursion.
- `public.keepalive()`: returns `now()`, callable by anon. `.github/workflows/keepalive.yml` calls it twice a week so the free project doesn't pause. GitHub turns off scheduled workflows after 60 days without commits; re-enable it on the Actions tab if that happens.
- `character_sheets`: legacy v1 table, read-only backup. Don't write to it or drop it without asking.
- Use the Supabase MCP for schema changes (`apply_migration`), then run security advisors. Never put the service-role key in client code. The publishable key in `config.js` is meant to be public.

## Workflow
- **Test:** serve the folder locally (`python -m http.server 8765` in the repo) and open `/tests/` (also live at https://halburka13.github.io/dnd-sheet/tests/). It loads the app with `?test=1` (separate `dndtest` storage, no sync, no service worker) and runs the rule checks; all must pass. Add a check when you add a rule. Then look at `/` and `/town/` by hand. Unregister the service worker between runs on localhost, or you get the cached old page.
- **Deploy:** commit and push to `main`. GitHub Pages publishes in about 1 minute.
- **When to bump caches:** bump `CACHE` in `sw.js` (and `town/sw.js`) whenever the service worker logic changes or you need devices to drop stale files.
- **After a deploy, tell the user:** open the app twice on each device.
- **Pushing (owner):** the owner wants finished, tested changes committed and pushed to `main` without asking first. Summarize what was pushed afterwards.
- **Pushing (GM or anyone else):** branch named after the change (e.g. `town-weather`), commit, push the branch, open a pull request to `main` with a short plain-language summary and what was tested. Don't merge it yourself.
- **Town changes:** follow the recipe in [`docs/TOWN-APP.md`](docs/TOWN-APP.md); always commit `index.html` and the regenerated `town/index.html` together.

## Conventions
- Keep everything in single files with no bundler. External scripts are only allowed if vendored (one exception: YouTube’s player script, loaded on demand by `town/sounds.js`).
- **Accessibility:** tap targets at least 36–44px, `aria-label` on icon buttons, and a working light/dark theme via CSS variables.
- **Text:** use typographic apostrophes and quotes in UI text (’ “ ”) and plain ASCII in code.
- **Destructive actions** (remove, archive, reset) go through a confirm modal. Nothing is hard-deleted on the server; characters are archived.
- **Content:** don't reproduce copyrighted rulebook text. Feature descriptions are short paraphrases.
