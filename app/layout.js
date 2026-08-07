import './globals.css';
import { cookies } from 'next/headers';
import { SITE_NAME } from '../lib/config.js';

export const metadata = {
  title: SITE_NAME,
  description: 'a personal archive',
};

// The chosen colour rides along in a cookie, so the server can put it on
// <html> directly — no boot script, no flash, nothing to hydrate.
export default async function RootLayout({ children }) {
  const theme = (await cookies()).get('theme')?.value ?? 'ochre';

  return (
    <html lang="en" data-theme={theme}>
      <body>
        <div className="page">{children}</div>
      </body>
    </html>
  );
}
