import { saveLink } from '../../../lib/db.js';
import { authorized, denied } from '../../../lib/auth.js';
import { fetchMeta, normalizeUrl, hostname } from '../../../lib/meta.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  if (!(await authorized(request))) return denied();

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'expected JSON' }, { status: 400 });
  }

  let url;
  try {
    url = normalizeUrl(body.url);
  } catch {
    return Response.json({ error: 'not a valid URL' }, { status: 400 });
  }

  // Go get the real title; fall back to whatever the browser tab said.
  const meta = await fetchMeta(url);

  const link = await saveLink({
    url,
    title: meta.title ?? body.title ?? null,
    description: meta.description ?? null,
    site: hostname(url),
    note: body.note?.trim() || null,
    quote: body.quote?.trim() || null,
    tags: body.tags,
    to_read: body.to_read ? 1 : 0,
    source: body.source ?? 'manual',
    status: meta.status,
    checked_at: new Date().toISOString(),
  });

  // The extension's pill wants the new highlight's id so a note can
  // be hung on it right there on the page.
  return Response.json({ ok: true, link, annotationId: link.annotationId ?? null });
}
