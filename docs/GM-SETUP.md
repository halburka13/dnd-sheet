# GM setup: changing the town app with Claude

This is for the GM, who wants their own Claude to work on the town app. Once you’re set up, you describe what you want (“add a weather tracker to the town”, “make events cost or give gold”) and Claude makes the change, tests it and opens a pull request.

## 1. The owner gives you access (done once by the player)
The player (repo owner, `halburka13`) does these:
1. **GitHub:** repo **Settings → Collaborators → Add people**, and enter the GM’s GitHub username. The GM accepts the email invite.
2. **App account:** on supabase.com, **Authentication → Users → Add user → Create new user** with the GM’s email and a temporary password, tick **Auto Confirm User**. (Skip if the GM already has one.)
3. **Share the town:** in the app, **Town → Share**, paste the GM’s user code (the GM finds it on their **Sync** tab), choose **Can edit**.

## 2. On the GM’s computer (once)
1. Install **Git**, **Python 3** and **Claude Code** (desktop app or CLI).
2. Clone the repo:
   ```
   git clone https://github.com/halburka13/dnd-sheet.git
   ```
3. Open the `dnd-sheet` folder in Claude Code. Claude reads `CLAUDE.md` automatically.
4. Sign in to the town app (https://halburka13.github.io/dnd-sheet/town/) with your app account and change the temporary password (**Sync → Change password**).

## 3. Asking Claude for a change
Start a session in the repo folder and say what you want, for example:

> Read docs/TOWN-APP.md. Add a “Weather” card to the town with the current weather and a button that rolls on a weather table.

Claude will (as `CLAUDE.md` tells it to for anyone who isn’t the owner):
1. Make a new branch.
2. Change `index.html`, run `python build-town.py`, add tests in `tests/index.html`.
3. Run the tests page and check the town app in a local browser.
4. Commit, push the branch and **open a pull request** to `main`.

The player then looks at the pull request and merges it (or asks their Claude to review and merge it). About a minute after the merge, the change is live, and devices offer “New version ready”.

## 4. What needs the owner
- **Merging to `main`** (that’s what goes live).
- **The Supabase dashboard:** new app accounts, restoring the project when it pauses after about a week without use, and any database schema change. Town features normally don’t need one: everything lives in the town’s JSON.
- **Characters:** they are private to the player; the GM’s account can’t see them, and town changes shouldn’t touch character code.

## 5. Handy commands
Run the app locally (in the repo folder):
```
python -m http.server 8765
```
Then open http://localhost:8765/town/ and http://localhost:8765/tests/.

Rebuild the town app after editing `index.html`:
```
python build-town.py
```
