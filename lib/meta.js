// Fetching a page and pulling its title/description out of the HTML.
// No dependencies — just fetch and a few regexes.

const UA =
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 ' +
  '(KHTML, like Gecko) Chrome/126.0 Safari/537.36';

const TRACKING_PARAMS = [
  'fbclid', 'gclid', 'mc_cid', 'mc_eid', 'igshid', 'ref_src', 'ref_url',
];

/** Trim tracking junk so the same article saved twice is one row. */
export function normalizeUrl(raw) {
  const url = new URL(String(raw).trim());
  for (const key of [...url.searchParams.keys()]) {
    if (/^utm_/i.test(key) || TRACKING_PARAMS.includes(key.toLowerCase())) {
      url.searchParams.delete(key);
    }
  }
  return url.toString();
}

export function hostname(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function decodeEntities(text) {
  if (!text) return text;
  return text
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&quot;/g, '"')
    .replace(/&apos;|&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function clean(text, max = 500) {
  if (!text) return null;
  const out = decodeEntities(text).replace(/\s+/g, ' ').trim();
  return out ? out.slice(0, max) : null;
}

function metaTag(html, attr, value) {
  const re = new RegExp(`<meta[^>]+${attr}=["']${value}["'][^>]*>`, 'i');
  const tag = html.match(re)?.[0];
  if (!tag) return null;
  return tag.match(/content=["']([^"']*)["']/i)?.[1] ?? null;
}

/**
 * Returns { title, description, status } — status is 'alive', 'dead' or 'unknown'.
 * Never throws; a page that won't load is data, not an error.
 */
export async function fetchMeta(url, { timeout = 12000 } = {}) {
  try {
    const res = await fetch(url, {
      headers: { 'user-agent': UA, accept: 'text/html,*/*' },
      redirect: 'follow',
      signal: AbortSignal.timeout(timeout),
    });

    if (res.status === 404 || res.status === 410) {
      return { title: null, description: null, status: 'dead' };
    }
    if (!res.ok) {
      // 403/429 usually means bot-blocked, not gone.
      return { title: null, description: null, status: 'unknown' };
    }

    const type = res.headers.get('content-type') ?? '';
    if (!type.includes('html')) {
      return { title: null, description: null, status: 'alive' };
    }

    const html = (await res.text()).slice(0, 500_000);
    const title =
      clean(metaTag(html, 'property', 'og:title')) ??
      clean(metaTag(html, 'name', 'twitter:title')) ??
      clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1], 300);
    const description =
      clean(metaTag(html, 'property', 'og:description')) ??
      clean(metaTag(html, 'name', 'description'));

    return { title, description, status: 'alive' };
  } catch (err) {
    const gone = ['ENOTFOUND', 'ECONNREFUSED', 'EAI_AGAIN'].includes(err?.cause?.code);
    return { title: null, description: null, status: gone ? 'dead' : 'unknown' };
  }
}
