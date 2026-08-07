import { listLinks, countLinks, allTags, randomLink } from '../lib/db.js';
import { SITE_NAME } from '../lib/config.js';
import LinkActions from './LinkActions.js';
import ThemePicker from './ThemePicker.js';
import Again from './Again.js';

export const dynamic = 'force-dynamic';

const PAGE_SIZE = 25;

const SHELVES = [
  { key: '', label: 'Saved' },
  { key: 'favorites', label: 'Favorites' },
  { key: 'toread', label: 'To read' },
];

function monthLabel(key) {
  const [year, month] = key.split('-');
  return new Date(Number(year), Number(month) - 1, 1).toLocaleDateString('en-US', {
    month: 'long',
    year: 'numeric',
  });
}

/** "just now" → "3 mo ago"; the exact date lives in the hover title. */
function timeAgo(iso) {
  const mins = Math.floor((Date.now() - new Date(iso)) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins} min ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs} hr ago`;
  const days = Math.floor(hrs / 24);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  if (days < 35) return `${Math.floor(days / 7)} wk ago`;
  const months = Math.floor(days / 30.4);
  if (months < 12) return `${months} mo ago`;
  return `${Math.max(1, Math.floor(days / 365.25))} yr ago`;
}

function exactDate(iso) {
  return new Date(iso).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
}

function faviconUrl(site) {
  return `https://www.google.com/s2/favicons?domain=${encodeURIComponent(site)}&sz=64`;
}

function href({ q = '', tag = '', shelf = '', page = 1 } = {}) {
  const params = new URLSearchParams();
  if (q) params.set('q', q);
  if (tag) params.set('tag', tag);
  if (shelf) params.set('shelf', shelf);
  if (page > 1) params.set('page', String(page));
  const s = params.toString();
  return s ? `/?${s}` : '/';
}

/** Break the flat list into month runs, keeping the newest-first order. */
function byMonth(links) {
  const groups = [];
  for (const link of links) {
    const key = link.saved_at.slice(0, 7);
    if (groups.at(-1)?.key !== key) groups.push({ key, items: [] });
    groups.at(-1).items.push(link);
  }
  return groups;
}

export default async function Feed({ searchParams }) {
  const { q = '', tag = '', shelf = '', page: pageParam = '1', random = '' } = await searchParams;
  const page = Math.max(1, Number(pageParam) || 1);

  // "random" is its own quiet view: one old thing, nothing else on the page.
  const matching = random ? 1 : await countLinks({ q, tag, shelf });
  const links = random
    ? [await randomLink()].filter(Boolean)
    : await listLinks({ q, tag, shelf, limit: PAGE_SIZE, offset: (page - 1) * PAGE_SIZE });
  const lastPage = Math.max(1, Math.ceil(matching / PAGE_SIZE));
  const tagOptions = await allTags();
  const thisMonth = new Date().toISOString().slice(0, 7);

  return (
    <>
      <header className="masthead">
        <h1>
          <a href="/">{SITE_NAME}</a>
        </h1>
        <nav className="masthead-links">
          <a href="/?random=1">random</a>
          <a href="/add">add</a>
          <ThemePicker />
        </nav>
      </header>

      {!random && (
        <>
          <nav className="tabs">
            {SHELVES.map((s) => (
              <a
                key={s.key}
                className={shelf === s.key ? 'active' : ''}
                href={href({ q, tag, shelf: s.key })}
              >
                {s.label}
              </a>
            ))}
          </nav>

          <form className="search" action="/">
            <input
              type="search"
              name="q"
              defaultValue={q}
              placeholder="Search the archive…"
              aria-label="Search the archive"
            />
            {shelf && <input type="hidden" name="shelf" value={shelf} />}
            {tag && <input type="hidden" name="tag" value={tag} />}
          </form>
        </>
      )}

      {!random && (q || tag) && (
        <p className="filterline">
          {matching} link{matching === 1 ? '' : 's'}
          {q && <> matching “{q}”</>}
          {tag && (
            <>
              {' '}
              tagged <span className="tag">{tag}</span>
            </>
          )}{' '}
          · <a href={href({ shelf })}>clear</a>
        </p>
      )}

      {links.length === 0 ? (
        <p className="empty">
          {q || tag ? 'Nothing matches that.' : 'Nothing here yet.'}
        </p>
      ) : (
        byMonth(links).map((group, i) => (
          <section key={group.key}>
            {/* the current month needs no announcement */}
            {group.key !== thisMonth && (
              <h2 className={i === 0 && !random ? 'month first' : 'month'}>
                {monthLabel(group.key)}
              </h2>
            )}
            <ul className="links">
              {group.items.map((link) => (
                <li key={link.id}>
                  {link.site ? (
                    <img
                      className="favicon"
                      src={faviconUrl(link.site)}
                      alt=""
                      width="18"
                      height="18"
                      loading="lazy"
                    />
                  ) : (
                    <span className="favicon favicon-blank" />
                  )}
                  <div className="entry">
                    <div className="title">
                      <a href={link.url} target="_blank" rel="noreferrer">
                        {link.title || link.url}
                      </a>
                      <a
                        className="domain"
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {link.site}
                      </a>
                    </div>
                    <div className="meta">
                      <span title={exactDate(link.saved_at)}>{timeAgo(link.saved_at)}</span>
                      {(link.tags ?? '')
                        .split(',')
                        .filter(Boolean)
                        .map((t) => (
                          <a key={t} className="tag" href={href({ tag: t, shelf })}>
                            {t}
                          </a>
                        ))}
                      {link.status === 'dead' && <span className="dead">gone</span>}
                      <LinkActions
                        id={link.id}
                        favorite={link.favorite}
                        toRead={link.to_read}
                        note={link.note}
                        tags={link.tags}
                        allTags={tagOptions}
                      />
                    </div>
                    {link.note
                      ? link.note.split(/\n{2,}/).map((paragraph, i) => (
                          <p className="note" key={i}>
                            <mark>{paragraph}</mark>
                          </p>
                        ))
                      : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>
        ))
      )}

      {random && links.length > 0 && (
        <nav className="pager random-foot">
          <Again />
        </nav>
      )}

      {!random && (page > 1 || page < lastPage) && (
        <nav className="pager">
          <span>{page > 1 && <a href={href({ q, tag, shelf, page: page - 1 })}>← back</a>}</span>
          <span className="pager-where">
            {page} / {lastPage}
          </span>
          <span>{page < lastPage && <a href={href({ q, tag, shelf, page: page + 1 })}>next →</a>}</span>
        </nav>
      )}
    </>
  );
}
