# D&D Character Sheet & Town Manager

Two offline-friendly web apps for a D&D 5e (2014) campaign. They install on a tablet, phone or computer, keep working without internet, and sync through one shared online database.

| App | Address | What it's for |
|---|---|---|
| **Character app** | https://halburka13.github.io/dnd-sheet/ | Character sheets (several characters), plus a Town tab |
| **Town app** | https://halburka13.github.io/dnd-sheet/town/ | Only the town: treasury, income, projects, chronicle. Made for sharing with the GM |

Both apps use the same towns, so a change in one shows up in the other after it syncs.

---

## Installing on a device

Do this once per device, for each app you want.

1. Open the address in **Chrome** (Android, Windows or Mac) or **Edge**.
2. Install it:
   - **Android:** ⋮ menu → **Add to home screen** → **Install**
   - **Computer:** the install icon at the right end of the address bar, or ⋮ → **Cast, save, and share** → **Install page as app**
3. Open the app from its new icon, go to the **Sync** tab, and sign in.

Each app has its own sign-in, so sign in to both. The first time, open the app while online so it can save a copy for offline use.

## Using the character app

- **Combat:** HP (damage uses temp HP first), AC with a Shield toggle, concentration, conditions, exhaustion, death saves, attacks, and features with charges.
- **Spells:** spell slots, pact slots, Cast buttons, prepared spells, rituals, and Cantrip Formulas. Under **Spellcasting classes** you can add a class for a new character (for example Cleric, WIS, prepares spells).
- **Character / Inventory / Notes:** abilities, saves, skills, coins, items, attunement, and session notes.
- **Short rest / Long rest:** buttons at the top that refill slots, HP, hit dice and features.
- **Characters:** tap the name at the top to switch characters, start a **New character** (blank sheet), or **Archive** one. Archived characters are never deleted, and you can restore them from the same list.

## Using the town app (or the Town tab)

- **End turn** adds income, subtracts expenses, and writes the result in the chronicle.
- **Add transaction** puts money into the treasury or takes it out, with a note.
- **Town stats** are anything the GM tracks, such as population, morale or defense.
- **Buildings & projects:** if a planned project has a cost, a button pays it from the treasury.
- **New town** and the town picker let you run more than one town.

## Living wallpaper

https://halburka13.github.io/dnd-sheet/wallpaper/ draws the town as an animated scene that follows the real time and weather. It only reads the town and never changes it.

- **Buildings:** each town project is drawn by its name and status. *Planned* shows marker flags, *Building* shows scaffolding, *Done* shows the finished building. Known types: tower, temple, tavern, market, forge, mill, farm; anything else becomes a hall. "Walls" are the wooden palisades at both ends of the valley. The fort on the hill is always there, unless a project named fort, keep or castle gives it another status.
- **Settings:** move the mouse and click the gear at the bottom right to set your city and sign in. Without a sign-in it shows the last known buildings.
- **As a wallpaper on Windows:** the small tray app in `wallpaper/windows/` shows the page behind the desktop icons and pauses it while a maximized or full-screen window is in use. Build it with the .NET 11 SDK: `dotnet publish wallpaper/windows -c Release -o ../EvermoreWallpaper`, then run `EvermoreWallpaper.exe`. Right-click its tray icon for settings, pause, start with Windows and exit. Starting it a second time opens the settings.
- **As a wallpaper on Android (tablet or phone):** on the device, open https://halburka13.github.io/dnd-sheet/wallpaper/android/EvermoreWallpaper.apk in Chrome, install it (Android asks once to allow installs from Chrome), open **Evermore Wallpaper**, set your city and tap **Set as wallpaper**. It only draws while the home screen is visible. Drawing changes arrive from the website by themselves; the app only needs reinstalling if `wallpaper/android/` changes.
- **Changing the Android app:** raise `versionCode` in the manifest and push. GitHub builds it and tries it on an emulator (Actions → *Android wallpaper*, with pictures). Then download the `unsigned-app` artifact and run `python wallpaper/android/sign.py unsigned.apk wallpaper/android/EvermoreWallpaper.apk ../evermore-android-key`. That key folder is only on the owner's PC: back it up, never commit it. Without it, updates can't install over the old app.
- **Previews:** add for example `?hour=21&weather=storm&demo=all` to the address (`weather`: clear, cloud, rain, storm, snow, fog).
- **Look:** a flat ink-and-wash drawing in the manner of old engraved town views. Tall screens get their own viewpoint, looking from the city towards the inn and Griffon's Peak. Its cliffs, roads, walls, fields and settlements are traced from the campaign map (coordinates at the top of `wallpaper/town.js`). The country beyond follows the area map: the mountains and Evermore Swamp in the west, the river, watchtowers and villages on the northern plain, Griffon's Peak in the east.
- **Code:** `wallpaper/town.js` draws the land and buildings once; `wallpaper/app.js` handles time, weather, sync and motion. It uses three layers (sky, land, moving things) so that only what changes is redrawn, about 8 times a second (up to 20 in rain or snow), and nothing while paused. When you change either file, raise the `?v=` number in `wallpaper/index.html` and `wallpaper/sw.js`.

## Using the soundboard (town app, **Sounds** tab)

- **Music:** tap Tavern, Forest, Battle or Boss. The music fades from one to the next. Tap the playing button again, or **Stop music**, to fade out. It keeps playing while you use the Town tab.
- **Sound effects** play on top of the music.
- **Quiet for talking** turns the music down until you tap it again. You can also set the volumes and the fade length.
- **Your own sounds:** add your own audio files (MP3 works everywhere). They get their own button, or you can put them on a scene to replace its built-in music. They stay on that device only.
- **YouTube links:** paste a video or playlist link to use it as a track, like your own files. They need the internet, show YouTube’s small player while playing, and can have ads. Some videos aren’t allowed outside YouTube; try another upload of the same music.
- To play through a speaker, connect the tablet to it by Bluetooth as usual.

## Offline and syncing

- Every change is saved on the device first, so the apps never wait for the internet.
- When you're offline, a gold **"Offline"** label appears at the top. Keep playing as normal.
- When the device is back online, it syncs by itself: on opening, about every 20 seconds while open, and right after reconnecting. Tap the gold label to sync immediately.
- If two devices changed **different** things, both changes are kept. If they changed the **same** thing, the newer edit wins. The exceptions are gold and the town treasury, where both devices' changes are added together, and the chronicle, where entries from both are combined.
- **Backups:** on the **Sync** tab, **Save backup file** saves a copy to Downloads. **Load backup** adds it as a new character or town, so nothing gets overwritten.

## Sharing a town with the GM

1. **Make the GM an account:** on supabase.com, open the project, then **Authentication → Users → Add user → Create new user**. Enter his email and a temporary password, and tick **Auto Confirm User**.
2. **The GM signs in** to the town app, changes his password (**Sync → Change password**), and copies his **user code** from the Sync tab.
3. **Share the town:** in the Town tab, tap **Share**, paste his code, and choose **Can edit** or **View only**.

The GM only sees towns that were shared with him, never anyone's characters.

## Updating the apps

When Claude provides new files:

```powershell
Copy-Item -Path "D:\Downloads\<unzipped folder>\*" -Destination "D:\repositories\dnd-sheet\dnd-sheet-repo" -Recurse -Force
cd D:\repositories\dnd-sheet\dnd-sheet-repo
git add -A
git commit -m "Describe the update"
git push
```

GitHub Pages updates about a minute later. Each device picks up the new version the **second** time the app is opened.

If you change `index.html` yourself, run `python build-town.py` before committing. It rebuilds the town app from the same file.

## Troubleshooting

- **The town address shows the character sheet:** use the address with a slash at the end (`/dnd-sheet/town/`) and refresh once. This was fixed in v4. Open the character app twice after updating so the fix takes over.
- **An update doesn't appear:** close the app completely and open it again. Still nothing? Open the address in a Chrome tab and refresh twice.
- **Sync stopped working after a break:** a GitHub job (“Keep Supabase awake”, on the repo’s Actions tab) now pings the database twice a week so this shouldn’t happen. If it still does: free Supabase projects pause after about a week without use. Sign in at supabase.com and press **Restore project**. The apps keep working offline in the meantime and catch up afterwards.
- **"Sync isn't set up":** `config.js` is missing its project URL or key. It's already filled in for this project, so re-upload it if it was replaced.
- **Last resort reset:** first check the Sync tab says **Synced**. Then in Chrome go to ⋮ → **Settings** → **Site settings** → **All sites** → **halburka13.github.io** → **Delete data**, and sign in again. Everything downloads from your account.

## Accounts and passwords

- **supabase.com dashboard:** you sign in with GitHub. This is only for managing the database.
- **App login:** the email and password created under **Authentication → Users**. This is what you type in the apps.
- **Database password:** not used by the apps. You can reset it any time in **Project Settings → Database**.

Keep the app login in a password manager such as Samsung Pass or Google Password Manager.

## Files

| File | Purpose |
|---|---|
| `index.html` | The character app (everything in one file) |
| `town/` | The town app. `town/index.html` is generated by `build-town.py` |
| `sw.js`, `town/sw.js` | Offline support for each app |
| `config.js` | Supabase project address and public key (safe to publish) |
| `supabase.js` | Sync library, stored locally so it works offline |
| `manifest.webmanifest`, `icon-*.png` | App name and icons for installing |
| `supabase-setup.sql` | Database tables and access rules (already applied) |
| `DEVELOPER.md` | Technical notes on how the apps and sync work, for the GM |
| `docs/GM-SETUP.md` | How the GM gets set up to change the town app with Claude |
| `docs/TOWN-APP.md` | How the town app works and how to add town features (for the GM and Claude) |
| `town/sounds.js` | The soundboard: built-in music and effects, made in code |
| `tests/` | Rule checks for the app: open `/tests/` in a browser, all must pass |
| `CLAUDE.md` | Instructions Claude reads automatically when working on this repo |
