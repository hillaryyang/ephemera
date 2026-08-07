// Keeps the archive private when it's hosted. Pages need the unlock cookie;
// API routes check the key themselves (the extension sends a header instead).
//
//   ARCHIVE_KEY unset  -> nothing is locked (your laptop)
//   PUBLIC_READS=1     -> anyone can read it, only writing needs the key
import { NextResponse } from 'next/server';

const KEY = process.env.ARCHIVE_KEY || null;
const PUBLIC_READS = process.env.PUBLIC_READS === '1';

export function middleware(request) {
  if (!KEY || PUBLIC_READS) return NextResponse.next();

  const { pathname } = request.nextUrl;
  if (pathname.startsWith('/unlock') || pathname.startsWith('/api/')) {
    return NextResponse.next();
  }
  if (request.cookies.get('archive_key')?.value === KEY) return NextResponse.next();

  return NextResponse.redirect(new URL('/unlock', request.url));
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|icon.svg|favicon.ico|robots.txt).*)'],
};
