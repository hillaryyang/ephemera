// All database access lives in this one file.
//
// Local development and the hosted site run the SAME code: the libSQL client
// speaks to a plain SQLite file when DATABASE_URL is unset, and to Turso when
// it's set. Nothing else in the app knows the difference.
//
//   (nothing set)                     -> data/archive.db on this laptop
//   DATABASE_URL=libsql://…-you.turso.io
//   DATABASE_AUTH_TOKEN=…             -> the hosted archive
import { createClient } from '@libsql/client';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const LOCAL_FILE = process.env.ARCHIVE_DB ?? path.join(process.cwd(), 'data', 'archive.db');
const URL = process.env.DATABASE_URL || `file:${LOCAL_FILE}`;
const IS_LOCAL = URL.startsWith('file:');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS links (
  id          INTEGER PRIMARY KEY,
  url         TEXT NOT NULL UNIQUE,
  title       TEXT,
  description TEXT,
  site        TEXT,
  note        TEXT,
  folder      TEXT,
  tags        TEXT,
  favorite    INTEGER NOT NULL DEFAULT 0,
  to_read     INTEGER NOT NULL DEFAULT 0,
  source      TEXT NOT NULL DEFAULT 'manual',
  saved_at    TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'unknown',
  checked_at  TEXT,
  deleted_at  TEXT
);
CREATE INDEX IF NOT EXISTS links_saved_at ON links(saved_at DESC);
CREATE TABLE IF NOT EXISTS annotations (
  id          INTEGER PRIMARY KEY,
  link_id     INTEGER NOT NULL,
  quote       TEXT NOT NULL,
  note        TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS annotations_link ON annotations(link_id);
`;

async function connect() {
  if (IS_LOCAL) mkdirSync(path.dirname(LOCAL_FILE), { recursive: true });

  const client = createClient({
    url: URL,
    authToken: process.env.DATABASE_AUTH_TOKEN,
  });

  if (IS_LOCAL) await client.execute('PRAGMA journal_mode = WAL');
  await client.executeMultiple(SCHEMA);

  // Older copies of the database predate these columns.
  const columns = (await client.execute('PRAGMA table_info(links)')).rows.map((c) => c.name);
  if (!columns.includes('tags')) await client.execute('ALTER TABLE links ADD COLUMN tags TEXT');
  if (!columns.includes('favorite'))
    await client.execute('ALTER TABLE links ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0');
  if (!columns.includes('to_read'))
    await client.execute('ALTER TABLE links ADD COLUMN to_read INTEGER NOT NULL DEFAULT 0');
  if (!columns.includes('deleted_at'))
    await client.execute('ALTER TABLE links ADD COLUMN deleted_at TEXT');

  // Highlights used to pile up in one links.quote blob, each new one appended
  // under the old with a blank line. They're rows of their own now — split any
  // blob into per-paragraph annotations, then drop the column.
  if (columns.includes('quote')) {
    const { rows } = await client.execute(
      "SELECT id, quote, saved_at FROM links WHERE quote IS NOT NULL AND TRIM(quote) <> ''"
    );
    for (const row of rows) {
      for (const piece of String(row.quote).split(/\n{2,}/)) {
        if (piece.trim()) await insertAnnotation(client, row.id, piece.trim(), row.saved_at);
      }
    }
    try {
      await client.execute('ALTER TABLE links DROP COLUMN quote');
    } catch {
      // a SQLite too old to drop a column — empty it so this never re-runs
      await client.execute('UPDATE links SET quote = NULL');
    }
  }

  return client;
}

/** One highlight on one link. The same passage saved twice stays one row —
   re-grabbing a sentence you already kept shouldn't double it. Returns the
   row's id either way. */
async function insertAnnotation(client, linkId, quote, createdAt, note = null) {
  await client.execute({
    sql: `INSERT INTO annotations (link_id, quote, note, created_at)
     SELECT ?, ?, ?, ?
     WHERE NOT EXISTS (SELECT 1 FROM annotations WHERE link_id = ? AND quote = ?)`,
    args: [linkId, quote, note, createdAt, linkId, quote],
  });
  const found = await client.execute({
    sql: 'SELECT id FROM annotations WHERE link_id = ? AND quote = ? ORDER BY id LIMIT 1',
    args: [linkId, quote],
  });
  return found.rows[0] ? Number(found.rows[0].id) : null;
}

/** One connection per process, reused across hot reloads in dev. */
function db() {
  return (globalThis.__archiveDb ??= connect());
}

/** "Reading, AI safety, " -> "reading,ai safety" */
export function normalizeTags(raw) {
  if (!raw) return null;
  const tags = String(raw)
    .split(',')
    .map((t) => t.trim().toLowerCase())
    .filter(Boolean);
  return tags.length ? [...new Set(tags)].join(',') : null;
}

function whereClause({ q, tag, shelf }) {
  const conditions = ['deleted_at IS NULL'];
  const args = [];
  if (q?.trim()) {
    const like = `%${q.trim()}%`;
    conditions.push(
      `(title LIKE ? OR url LIKE ? OR description LIKE ? OR note LIKE ? OR folder LIKE ? OR tags LIKE ?
        OR EXISTS (SELECT 1 FROM annotations a
                   WHERE a.link_id = links.id AND (a.quote LIKE ? OR a.note LIKE ?)))`
    );
    args.push(like, like, like, like, like, like, like, like);
  }
  if (tag?.trim()) {
    conditions.push(`(',' || tags || ',') LIKE ?`);
    args.push(`%,${tag.trim().toLowerCase()},%`);
  }
  if (shelf === 'favorites') conditions.push('favorite = 1');
  if (shelf === 'toread') conditions.push('to_read = 1');
  return { where: `WHERE ${conditions.join(' AND ')}`, args };
}

export async function listLinks({ q = '', tag = '', shelf = '', limit = 50, offset = 0 } = {}) {
  const { where, args } = whereClause({ q, tag, shelf });
  const client = await db();
  const result = await client.execute({
    sql: `SELECT * FROM links ${where} ORDER BY saved_at DESC LIMIT ? OFFSET ?`,
    args: [...args, limit, offset],
  });
  return withAnnotations(client, result.rows);
}

/** The page's worth of links, each carrying its highlights. */
async function withAnnotations(client, rows) {
  if (!rows.length) return rows;
  const ids = rows.map((r) => r.id);
  const result = await client.execute({
    sql: `SELECT id, link_id, quote, note FROM annotations
     WHERE link_id IN (${ids.map(() => '?').join(',')}) ORDER BY id`,
    args: ids,
  });
  const byLink = new Map();
  for (const a of result.rows) {
    if (!byLink.has(a.link_id)) byLink.set(a.link_id, []);
    byLink.get(a.link_id).push({ id: Number(a.id), quote: a.quote, note: a.note });
  }
  return rows.map((r) => ({ ...r, annotations: byLink.get(r.id) ?? [] }));
}

export async function countLinks({ q = '', tag = '', shelf = '' } = {}) {
  const { where, args } = whereClause({ q, tag, shelf });
  const result = await (await db()).execute({
    sql: `SELECT COUNT(*) AS n FROM links ${where}`,
    args,
  });
  return Number(result.rows[0].n);
}

export async function saveLink(link) {
  const row = {
    url: link.url,
    title: link.title ?? null,
    description: link.description ?? null,
    site: link.site ?? null,
    note: link.note ?? null,
    folder: link.folder ?? null,
    tags: normalizeTags(link.tags),
    favorite: link.favorite ? 1 : 0,
    to_read: link.to_read ? 1 : 0,
    source: link.source ?? 'manual',
    saved_at: link.saved_at ?? new Date().toISOString(),
    status: link.status ?? 'unknown',
    checked_at: link.checked_at ?? null,
  };

  const client = await db();

  // Saving something twice keeps the original date and fills in blanks.
  // A highlight riding along becomes its own annotation on the link.
  await client.execute({
    sql: `INSERT INTO links (url, title, description, site, note, folder, tags, favorite, to_read, source, saved_at, status, checked_at)
     VALUES (:url, :title, :description, :site, :note, :folder, :tags, :favorite, :to_read, :source, :saved_at, :status, :checked_at)
     ON CONFLICT(url) DO UPDATE SET
       title       = COALESCE(excluded.title, links.title),
       description = COALESCE(excluded.description, links.description),
       site        = COALESCE(excluded.site, links.site),
       note        = COALESCE(excluded.note, links.note),
       folder      = COALESCE(links.folder, excluded.folder),
       tags        = COALESCE(excluded.tags, links.tags),
       favorite    = MAX(links.favorite, excluded.favorite),
       to_read     = MAX(links.to_read, excluded.to_read),
       status      = CASE WHEN excluded.status = 'unknown' THEN links.status ELSE excluded.status END,
       checked_at  = COALESCE(excluded.checked_at, links.checked_at),
       deleted_at  = NULL`,
    args: row,
  });

  const saved = await client.execute({
    sql: 'SELECT * FROM links WHERE url = ?',
    args: [row.url],
  });

  const quote = link.quote?.trim();
  const annotationId = quote
    ? await insertAnnotation(client, saved.rows[0].id, quote, new Date().toISOString())
    : null;
  return annotationId ? { ...saved.rows[0], annotationId } : saved.rows[0];
}

/** Deliberate edits from the UI — only touches the fields you pass. */
export async function updateLink(id, fields) {
  const sets = [];
  const args = [];
  if ('favorite' in fields) { sets.push('favorite = ?'); args.push(fields.favorite ? 1 : 0); }
  if ('to_read' in fields) { sets.push('to_read = ?'); args.push(fields.to_read ? 1 : 0); }
  if ('note' in fields) { sets.push('note = ?'); args.push(fields.note?.trim() || null); }
  if ('tags' in fields) { sets.push('tags = ?'); args.push(normalizeTags(fields.tags)); }
  if (!sets.length) return;
  await (await db()).execute({
    sql: `UPDATE links SET ${sets.join(', ')} WHERE id = ?`,
    args: [...args, id],
  });
}

/** Every tag in the archive, most-used first — feeds the picker and the rail. */
export async function allTags() {
  const result = await (await db()).execute(
    'SELECT tags FROM links WHERE tags IS NOT NULL AND deleted_at IS NULL'
  );
  const counts = new Map();
  for (const row of result.rows) {
    for (const tag of row.tags.split(',')) {
      if (tag) counts.set(tag, (counts.get(tag) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .map(([tag]) => tag);
}

/** Your words on one highlight; an empty note takes the words off. */
export async function noteAnnotation(id, note) {
  await (await db()).execute({
    sql: 'UPDATE annotations SET note = ? WHERE id = ?',
    args: [String(note ?? '').trim() || null, id],
  });
}

/** A highlight you didn't mean to keep. Gone for real — re-select the
   passage on the page if you want it back. */
export async function removeAnnotation(id) {
  await (await db()).execute({
    sql: 'DELETE FROM annotations WHERE id = ?',
    args: [id],
  });
}

/** Deleting only stamps the row, so "undo" can put it back untouched.
   Anything binned longer than a month is swept on the next delete. */
const BIN_DAYS = 30;

export async function deleteLink(id) {
  const client = await db();
  await client.execute({
    sql: 'UPDATE links SET deleted_at = ? WHERE id = ?',
    args: [new Date().toISOString(), id],
  });
  const cutoff = new Date(Date.now() - BIN_DAYS * 86400_000).toISOString();
  await client.execute({
    sql: `DELETE FROM annotations WHERE link_id IN
     (SELECT id FROM links WHERE deleted_at IS NOT NULL AND deleted_at < ?)`,
    args: [cutoff],
  });
  await client.execute({
    sql: 'DELETE FROM links WHERE deleted_at IS NOT NULL AND deleted_at < ?',
    args: [cutoff],
  });
}

/** Renames a tag everywhere it appears, folding it into an existing
   tag of the same name rather than doubling up. Returns how many changed. */
export async function renameTag(from, to) {
  const oldName = String(from ?? '').trim().toLowerCase();
  const newName = String(to ?? '').trim().toLowerCase().replace(/,/g, ' ');
  if (!oldName || !newName || oldName === newName) return 0;
  const client = await db();
  const { rows } = await client.execute({
    sql: `SELECT id, tags FROM links WHERE (',' || tags || ',') LIKE ?`,
    args: [`%,${oldName},%`],
  });
  for (const row of rows) {
    const renamed = row.tags.split(',').map((t) => (t === oldName ? newName : t));
    await client.execute({
      sql: 'UPDATE links SET tags = ? WHERE id = ?',
      args: [[...new Set(renamed.filter(Boolean))].join(','), row.id],
    });
  }
  return rows.length;
}

/** Strips a tag off every link that wears it. Returns how many changed. */
export async function deleteTag(tag) {
  const name = String(tag ?? '').trim().toLowerCase();
  if (!name) return 0;
  const client = await db();
  const { rows } = await client.execute({
    sql: `SELECT id, tags FROM links WHERE (',' || tags || ',') LIKE ?`,
    args: [`%,${name},%`],
  });
  for (const row of rows) {
    const kept = row.tags.split(',').filter((t) => t && t !== name);
    await client.execute({
      sql: 'UPDATE links SET tags = ? WHERE id = ?',
      args: [kept.length ? kept.join(',') : null, row.id],
    });
  }
  return rows.length;
}

export async function restoreLink(id) {
  await (await db()).execute({
    sql: 'UPDATE links SET deleted_at = NULL WHERE id = ?',
    args: [id],
  });
}

/** The enrich script's queue. */
export async function linksToCheck({ all = false } = {}) {
  const result = await (await db()).execute(
    all
      ? 'SELECT id, url, title FROM links WHERE deleted_at IS NULL ORDER BY saved_at DESC'
      : `SELECT id, url, title FROM links
         WHERE deleted_at IS NULL AND (checked_at IS NULL OR description IS NULL)
         ORDER BY saved_at DESC`
  );
  return result.rows;
}

export async function updateMeta(id, { title, description, status, checked_at }) {
  await (await db()).execute({
    sql: `UPDATE links SET
       title       = COALESCE(?, title),
       description = COALESCE(?, description),
       status      = ?,
       checked_at  = ?
     WHERE id = ?`,
    args: [title ?? null, description ?? null, status, checked_at, id],
  });
}
