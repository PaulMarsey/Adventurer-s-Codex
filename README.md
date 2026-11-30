# Adventurer's Codex

A campaign manager for tabletop RPGs. Session prep follows Sly Flourish's *Return of the Lazy Dungeon Master* eight steps; the wiki borrows World Anvil's linked articles and secret blocks. Works for D&D 5e, Shadowrun or any other system.

- **Web app:** https://paulmarsey.github.io/Adventurer-s-Codex/ (installable, works offline)
- **Android app:** [download the latest APK](https://github.com/PaulMarsey/Adventurer-s-Codex/releases/latest/download/adventurers-codex.apk)

The first launch loads a sample campaign, *The Lantern Road*, so there's something to explore. Delete it from **Campaign > Campaigns and backup** when you're ready.

## Install it

**Web app on a laptop or phone.** Open the link above in Chrome or Edge, then choose **Install** from the address bar or menu (or **Install on this device** on the Campaign screen). On an iPhone, use Safari's **Share > Add to Home Screen**. After the first visit it works with no internet.

**Android app.** On your phone, open the APK link above and open the download. The first time, Android asks you to allow installs from your browser; allow it and tap **Install**. To update, install a newer APK over the old one. Your campaigns stay.

**Moving campaigns between them.** Each install keeps its own campaigns on that device. Go to **Campaign > Campaigns and backup > Save a backup** on one, and **Restore from a backup** on the other. Backups include portraits. Saving one now and then is also your safety net if a browser clears its data.

## How it's built and published

Every push to `main` runs [`.github/workflows/build.yml`](.github/workflows/build.yml), which:

1. typechecks and runs the tests
2. builds the web app and publishes it to GitHub Pages
3. builds the APK and attaches it to a new [release](https://github.com/PaulMarsey/Adventurer-s-Codex/releases)

The APK takes about 15 to 20 minutes; follow it in the **Actions** tab. One-time setup if Pages isn't on yet: **Settings > Pages > Source: GitHub Actions**.

The APK is signed with React Native's standard development key, which is fine for installing on your own devices. Publishing on Google Play needs your own signing key; `eas.json` has a `production` profile for that.

**Alternative APK build with Expo's servers:** with a free Expo account, `npx eas-cli build -p android --profile apk` gives you a download link.

## Work on it

You need Node 20 or newer.

```bash
npm install
npx expo start        # then press w for the browser, or scan the QR code with Expo Go
npm run build:web     # installable web build in dist/
npm run serve:web     # try that build at http://localhost:3000
npm run typecheck
npm test
```

## What's in it

**Campaign home.** Your next session, the party with HP and AC, and a switch between DM and player view.

**Session prep (Lazy DM).** Each session is one page with the eight steps:

1. Review the characters: a note per PC on what they want
2. Create a strong start
3. Outline potential scenes: a checklist you tick off during play
4. Define secrets and clues: pulled from a campaign-wide pool; unrevealed ones carry into the next session automatically
5. Develop fantastic locations: linked wiki articles
6. Outline important NPCs: linked wiki articles
7. Choose relevant monsters: one tap sends them, or the whole party plus monsters, to the combat tracker
8. Select magic item rewards

After the game, mark the session **Played** and write a recap. Players see recaps in their **Journal**.

**Wiki (World Anvil style).** Articles for player characters, NPCs, locations, factions, items, monsters and lore. Each one can have a picture, details, tags and notes.

- `[[Mags Grindle]]` links to another article. `[[Mags Grindle|the old sweeper]]` changes the link text. Tapping a link to an article that doesn't exist yet creates it.
- Every article lists where it's **mentioned**, in other articles and in session notes.
- Text between `:::secret` and `:::` is sealed. Only the DM sees it.
- Each article is either **DM only** (wax seal) or **shared with players** (eye).
- `# Heading`, `- bullet`, `**bold**` and `*italic*` also work.

**Character sheets.** PCs and monsters have HP, armour, initiative bonus and abilities. The abilities match the campaign's system: STR to CHA for D&D with modifiers worked out, BOD to EDG for Shadowrun.

**Combat tracker.** Initiative is rolled for you and can be edited. It tracks rounds and turns, damage and healing, and conditions from your system's list. Damage to a PC updates their character sheet.

**Dice.** Tap dice to build a roll, or type one:

| Roll | Meaning |
| --- | --- |
| `2d6+3` | Sum of dice plus a modifier |
| `2d20kh1` / `2d20kl1` | Advantage / disadvantage |
| `4d6kh3` | Roll four, keep the best three |
| `12d6>=5` | Count hits (Shadowrun); flags glitches |

Long-press a die to roll it straight away. Tap a past roll to roll it again.

**Table screen.** A full-screen view for the players: a portrait, name and summary, with secrets always stripped out. Use **Show on table** on any article.

- **Phone or tablet:** mirror the screen to your TV with AirPlay or Chromecast. The screen stays awake while it's open.
- **Laptop:** open the web app, go to the table screen and tap **New window**. Drag that window to the TV. It updates live as you choose what to show from the main window.

## Good to know

- Campaigns are saved on the device: in the browser's storage for the web app, in the app's storage on Android. There are no accounts and no sync yet; use backups to move campaigns.
- Player view is a preview on the same device, useful for checking what's sealed. Separate DM and player devices need the sync described below.
- Portraits are shrunk to 512 pixels so they don't fill up storage.

## Project layout

```
src/app/               Screens (Expo Router: every file is a route)
  (tabs)/              Campaign, Prep, Wiki, Combat, Dice
  entity/[id].tsx      Article view
  edit/[id].tsx        Article editor and character sheet
  session/[id].tsx     Lazy DM prep page
  secrets.tsx          Secrets and clues pool
  table.tsx            Table screen
  campaigns.tsx        Switch, create and delete campaigns
src/components/        Shared UI, rich text, pickers, backup controls
src/lib/
  types.ts             Data model
  store.ts             All state and actions (Zustand, saved with AsyncStorage)
  dice.ts              Dice parser and roller
  richtext.ts          [[links]] and :::secret parsing
  templates.ts         Article types and game systems
  seed.ts              Sample campaign
  backup.ts            Backup file format
  storage*.ts          Where data is saved (IndexedDB on the web)
  files*.ts, images*.ts  Files and portraits (*.native.ts = phone version)
scripts/
  build-web.mjs        Web build: manifest, offline service worker, icons
assets/icon.svg        Source for the app icon
app.config.js          Base path and version numbers for builds
.github/workflows/     Web publishing and APK builds
```

## Ideas for next steps

- **Sync and real player accounts** (Supabase): the DM edits, players see only what's revealed on their own phones.
- **Maps with pins** linked to articles, shown on the table screen.
- **Timeline** of in-world events alongside session recaps.
- **Notion import** for an existing Lazy DM campaign planner.
- **Relationship graph** for NPCs and factions.
