import { updateLink } from '../../../lib/db.js';
import { authorized, denied } from '../../../lib/auth.js';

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

  const id = Number(body.id);
  if (!Number.isInteger(id) || id <= 0) {
    return Response.json({ error: 'missing id' }, { status: 400 });
  }

  const fields = {};
  if ('favorite' in body) fields.favorite = body.favorite;
  if ('to_read' in body) fields.to_read = body.to_read;
  if ('note' in body) fields.note = body.note;
  if ('quote' in body) fields.quote = body.quote;
  if ('tags' in body) fields.tags = body.tags;
  await updateLink(id, fields);

  return Response.json({ ok: true });
}
