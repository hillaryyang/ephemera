import { restoreLink } from '../../../lib/db.js';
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

  await restoreLink(id);
  return Response.json({ ok: true });
}
