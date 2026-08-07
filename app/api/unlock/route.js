import { COOKIE, KEY } from '../../../lib/auth.js';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request) {
  const form = await request.formData();
  const key = String(form.get('key') ?? '');

  function go(to, cookie) {
    const headers = { Location: new URL(to, request.url).toString() };
    if (cookie) headers['Set-Cookie'] = cookie;
    return new Response(null, { status: 303, headers });
  }

  if (!KEY || key !== KEY) return go('/unlock?bad=1');

  const secure = new URL(request.url).protocol === 'https:' ? '; Secure' : '';
  return go(
    '/',
    `${COOKIE}=${encodeURIComponent(key)}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`
  );
}
