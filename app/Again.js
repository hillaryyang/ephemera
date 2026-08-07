'use client';

import { useRouter } from 'next/navigation';

/** Re-runs the page on the server, which picks a new random link. */
export default function Again() {
  const router = useRouter();
  return (
    <button type="button" className="again" onClick={() => router.refresh()}>
      another →
    </button>
  );
}
