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
  page is saved and your selection becomes a yellow-marked note.
- **Click the toolbar button** to save the current page.
- **Alt+S** saves the page; **Alt+R** saves it to "To read"
  (customize at `chrome://extensions/shortcuts`).

Saving the same page again appends the new highlight under the old one.

## Organizing

- **Shelves:** Saved (everything), Favorites, To read.
- **Hover a row** for its three controls: **★** favorite, **▮** to read (click it
  again to take it off the shelf), and **edit**.
- **edit** opens the margin note — thoughts (rendered as highlights in the feed),
  tags, and delete (click twice). Nothing in there that a single click can do.
- **Tags** are subjects only, typed by hand; click one to filter. Imported links
  inherited their Chrome folder name as a starting tag. Reading-status folders
  ("to read", "要看的") became the To read shelf, not tags.
- **random** in the masthead resurfaces one old thing at a time.

## The colour

The dot in the masthead switches the accent — ochre, ink, moss, slate, clay. It
drives the active shelf, the star, the flag, the panel and the note highlights,
all from one variable. The choice rides in a cookie so the server renders it
straight onto `<html>` (no flash). Palettes live at the top of
[`app/globals.css`](app/globals.css); add one by copying a `[data-theme=…]`
block, then adding its name to `THEMES` and a `.swatch[data-swatch=…]` rule.

## What's where

```
app/page.js            the feed (shelves, months, pagination, random)
app/LinkActions.js     the ★ / to read / edit controls on each row
app/ThemePicker.js     the colour dot in the masthead
app/add/               the add form
app/api/save/route.js  POST a url -> fetch its title -> store it
app/api/update/        favorite / to-read / note / tag edits
app/globals.css        every color and font decision, in one file
lib/db.js              all database access — the only file that changes when we host it
lib/meta.js            fetching a page and reading its title/description
scripts/               import + enrich
extension/             the Chrome extension (load unpacked)
data/archive.db        your archive (SQLite, gitignored)
```

## Notes

- Storage is a single SQLite file at `data/archive.db`. Back it up by copying it.
- The extension talks to `http://localhost:3000`, so saves only work while
  `npm run dev` is running. Hosting it fixes that — and needs a key on the save
  endpoint first (there's no login; it's a one-person app).
- Site icons come from Google's public favicon service; everything else is local.
- Nothing here costs money and nothing calls an AI API.
