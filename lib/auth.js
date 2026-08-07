// There is no login. There is one secret, ARCHIVE_KEY, and two ways to present
// it: a header (the Chrome extension) or a cookie (a browser you've unlocked).
//
// If ARCHIVE_KEY isn't set at all — which is the case on your laptop — nothing
// is locked and everything works as it always has.
import { cookies } from 'next/headers';

export const COOKIE = 'archive_key';
export const KEY = process.env.ARCHIVE_KEY || null;

export async function authorized(request) {
  if (!KEY) return true;
  if (request?.headers.get('x-archive-key') === KEY) return true;
  return (await cookies()).get(COOKIE)?.value === KEY;
}

export function denied() {
  return Response.json({ error: 'not your archive' }, { status: 401 });
}
