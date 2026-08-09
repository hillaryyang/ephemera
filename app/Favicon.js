'use client';

import { useState } from 'react';

/** Google's favicon service answers with a 16px generic globe when a site
   has no icon of its own. That globe never ships: anything smaller than
   32px at our requested 64 flips to a quiet monogram chip instead. */
export default function Favicon({ site }) {
  const [monogram, setMonogram] = useState(!site);

  if (monogram) {
    return <span className="favicon favicon-letter">{(site?.[0] ?? '·').toUpperCase()}</span>;
  }

  return (
    <img
      className="favicon"
      src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(site)}&sz=64`}
      alt=""
      width="18"
      height="18"
      loading="lazy"
      onLoad={(e) => e.currentTarget.naturalWidth < 32 && setMonogram(true)}
      onError={() => setMonogram(true)}
    />
  );
}
