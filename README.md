# Ephemera

A personal archive of things I read. Reverse-chronological, searchable, honest
about which pages have died since I saved them.

Rename it in [`lib/config.js`](lib/config.js).

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
```

## Filling it

```bash
npm run import     # pulls in your Chrome bookmarks, with their original save dates
npm run enrich     # visits each link for its real title + finds the dead ones
```

`npm run import` reads Chrome's live bookmarks file directly — no export step.
Point it somewhere else if you use a different profile:

```bash
npm run import -- "/path/to/Chrome/Profile 1/Bookmarks"
```

Both are safe to re-run. Re-importing keeps the original save date and only
fills in blanks.

## The Chrome extension

`extension/` is a real Chrome extension. To install it:

1. Open `chrome://extensions`
2. Turn on **Developer mode** (top right)
3. **Load unpacked** → pick the `extension/` folder

(If it's already installed, hit the ↻ reload icon on the extension card after
pulling new extension code.)

Then, anywhere on the web (while the archive is running):

- **Select text → a small "Save to Ephemera" pill appears → click it.** The
  page is saved and your selection becomes a marker-yellow highlight. The
  pill then turns into a one-line **add a note?** field — Enter tucks your
  words under that highlight, Escape (or clicking away) skips it.
- **Click the toolbar button** to save the current page.
- **Right-click** → "Save to Ephemera" or "Save to 'To read'". On a link it
  saves the link; on selected text it saves the page with that highlight.
- **⌘⇧S** saves the page; **⌘⇧E** saves it to "To read"
  (Ctrl+Shift on Windows/Linux; rebind at `chrome://extensions/shortcuts`).
  If a shortcut does nothing, open that page — Chrome silently leaves a
  suggested key unassigned when something else already claims it.

Every highlight is its own line in the feed, in its own quotation marks —
grab two passages from the same page and you get two. Grabbing the exact
same passage twice doesn't double it. A highlight with a note under it wears
a dotted underline; click any highlight and the space under it opens for
your note, editable in place (Enter keeps it, emptying it takes it away).
Removing the highlight itself is the small × at the end of its line — a
second click to be sure.

The toolbar button, the shortcuts and the right-click menu all need to read
the current tab's address, which Chrome only hands over with the `activeTab`
permission — and only at the moment you invoke the extension. Without it every
save outside the archive's own domain fails before it reaches the network.

**When a save fails,** the toolbar icon shows a red `!` — hover it and the
tooltip says why (no key, archive unreachable, or a page Chrome won't let
extensions read, like `chrome://` tabs and the new-tab page). For the full
story, open `chrome://extensions`, click **service worker** on the Ephemera
card, and read the console. After editing anything in `extension/`, hit ↻ on
that card — a stale service worker is the usual reason a fix doesn't take.

## Adding from the feed

- **Paste a link** anywhere on the page (not in a box) and it saves straight
  away — the fastest way in.
- **Press `a`** for a one-line url box above the feed; enter saves, esc closes.
- **Press `/`** to jump to the search box.

The title comes from the page, so a bare url is enough.

## Tidying tags

Click **edit** beside the tag filter and every chip shows its controls at
once (**done** puts them away):

- **✎** renames a tag everywhere. If the new name already exists, the two
  merge instead of doubling up.
- **×** retires it — one more click confirms, and it comes off every link. The
  links stay; only the label goes.

## Organizing

There is no edit menu — everything is edited where it lives:

- **Shelves:** Saved (everything), Favorites, To read.
- **Hover a row** for its three marks: **★** favorite, **▮** to read (click it
  again to take it off the shelf), and delete (click twice; the row lingers
  a moment offering undo).
- **Tags** sit in the row. Hover shows a **+**: click it and a small
  dropdown of your tags opens under the field, best match on top — a few
  letters and Enter takes it, arrows move the choice, and words that match
  nothing become a new tag. Either way the chip is on before the network
  is. While the field is open each chip carries an **×** to take it off. Click a chip any other
  time to filter by it; click the filtering tag once more — chip or rail —
  and it lets go. Tags are subjects only; imported links inherited their
  Chrome folder name as a starting tag, and reading-status folders
  ("to read", "要看的") became the To read shelf, not tags.
- **Highlights** open when clicked — the space under the quote is for your
  note alone. Highlights themselves are the page's words: a bad grab is
  removed, not rewritten — the **×** at the end of its line, then a click
  to confirm.

## The colour

The dot in the masthead switches the accent — ochre, ink, moss, slate, clay. It
drives the active shelf, the star, the flag, the panel and the note highlights,
all from one variable. The choice rides in a cookie so the server renders it
straight onto `<html>` (no flash). Palettes live at the top of
[`app/globals.css`](app/globals.css); add one by copying a `[data-theme=…]`
block, then adding its name to `THEMES` and a `.swatch[data-swatch=…]` rule.

## Putting it online

Local and hosted run the same code. The difference is four environment
variables — with none of them set, you get the laptop version you already have.

**1. A database that isn't a file on your laptop.** Vercel throws away its
filesystem between requests, so `data/archive.db` can't live there.
[Turso](https://turso.tech) is SQLite, so nothing about the queries changes, and
it can swallow your existing file whole:

```bash
brew install tursodatabase/tap/turso
turso auth signup
turso db create ephemera --from-file data/archive.db
turso db show ephemera --url          # -> DATABASE_URL
turso db tokens create ephemera       # -> DATABASE_AUTH_TOKEN
```

That last step matters: `--from-file` uploads all your links with their original
save dates, so the hosted archive opens up looking exactly like this one.

**2. A key**, because there is no login. Any long random string:

```bash
openssl rand -hex 24
```

**3. Deploy.** Push this folder to a new GitHub repo, then import it at
[vercel.com/new](https://vercel.com/new) — free tier, no card. Before the first
deploy, add four Environment Variables: `DATABASE_URL`, `DATABASE_AUTH_TOKEN`,
`ARCHIVE_KEY`, and optionally `PUBLIC_READS=1` if you ever want the archive
readable by anyone (writing always needs the key). You choose the subdomain, so
it can be `ephemera.vercel.app`. A custom domain can be attached later from the
same settings page without touching the code.

**4. Point the extension at it.** Copy
[`extension/config.example.js`](extension/config.example.js) to
`extension/config.js` and fill in your URL (with `https://`) and your
`ARCHIVE_KEY` — `config.js` is gitignored, so the key never touches git. Add
your URL to `host_permissions` (and `exclude_matches`) in `manifest.json`, then
hit ↻ on the extension card in `chrome://extensions`.

Then open the site on your phone, type the key once, and it stays unlocked.

Re-running the local scripts against the hosted archive works too:

```bash
DATABASE_URL=libsql://… DATABASE_AUTH_TOKEN=… npm run enrich
```

## What's where

```
app/page.js            the feed (shelves, search, pagination)
app/Annotations.js     highlights on a row — a note under each, an × at the end
app/RowTags.js         tag chips on a row, with + to add and × to take off
app/LinkActions.js     the ★ / to read / delete marks on each row
app/Favicon.js         site icons, with a monogram when a site has none
app/ThemePicker.js     the colour dot in the masthead
app/TagRail.js         the searchable tag list in the left margin
app/api/save/route.js  POST a url -> fetch its title -> store it
app/api/update/        favorite / to-read / tag edits
app/api/annotation/    a note on one highlight, or the highlight's removal
app/unlock/            where a locked archive asks for its key
app/globals.css        every color and font decision, in one file
lib/db.js              all database access — local file or hosted, same code
lib/auth.js            the one secret, checked as a header or a cookie
lib/meta.js            fetching a page and reading its title/description
proxy.js               keeps the pages private when a key is set
scripts/               import + enrich
extension/             the Chrome extension (load unpacked)
data/archive.db        your archive when it's local (SQLite, gitignored)
```

## Notes

- Storage is a single SQLite file at `data/archive.db`. Back it up by copying it.
- Deleting is reversible: a link is stamped `deleted_at` and hidden, the row
  offers "undo" for eight seconds, and saving the same URL again brings it
  back. Rows binned more than 30 days ago are swept on the next delete.
- Without a `config.js`, the extension talks to `http://localhost:3000`, so
  saves only work while `npm run dev` is running.
- There is no login, just `ARCHIVE_KEY`. Leave it unset and nothing is locked;
  set it and the archive is private until a browser unlocks once or a request
  carries the key. Never commit it — `.env*` and `extension/config.js` are
  gitignored.
- Site icons come from Google's public favicon service; everything else is local.
- Nothing here costs money and nothing calls an AI API.
