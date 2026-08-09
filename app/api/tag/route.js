import { deleteTag, renameTag } from '../../../lib/db.js';
import { authorized, denied } from '../../../lib/auth.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Housekeeping for a tag itself, across every link that wears it.
 * The links are never touched — only their labels.
 *
 *   { tag: 'jobs' }              -> retire the tag
 *   { tag: 'jobs', to: 'work' }  -> rename it
 */
export async function POST(request) {
  if (!(await authorized(request))) return denied();

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'expected JSON' }, { status: 400 });
  }

  const tag = String(body.tag ?? '').trim();
  if (!tag) return Response.json({ error: 'missing tag' }, { status: 400 });

  const to = body.to == null ? null : String(body.to).trim();
  if (to !== null && !to) return Response.json({ error: 'empty new name' }, { status: 400 });

  const changed = to ? await renameTag(tag, to) : await deleteTag(tag);
  return Response.json({ ok: true, changed });
}
