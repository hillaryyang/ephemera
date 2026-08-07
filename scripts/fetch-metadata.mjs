// Visits every link that hasn't been checked, grabs its real title and
// description, and finds out which ones are already gone.
//
//   npm run enrich          only the unchecked ones
//   npm run enrich -- --all recheck everything

import { linksToCheck, updateMeta } from '../lib/db.js';
import { fetchMeta } from '../lib/meta.js';

const all = process.argv.includes('--all');
const CONCURRENCY = 8;

const rows = await linksToCheck({ all });

if (rows.length === 0) {
  console.log('Nothing to check. (Use --all to recheck everything.)');
  process.exit(0);
}

console.log(`Checking ${rows.length} links…\n`);

const dead = [];
let done = 0;
let alive = 0;

async function worker(queue) {
  while (queue.length) {
    const row = queue.shift();
    const meta = await fetchMeta(row.url);
    await updateMeta(row.id, { ...meta, checked_at: new Date().toISOString() });

    done += 1;
    if (meta.status === 'dead') dead.push(row);
    if (meta.status === 'alive') alive += 1;

    const mark = { alive: '·', dead: '✕', unknown: '?' }[meta.status];
    process.stdout.write(
      `${String(done).padStart(4)}/${rows.length} ${mark} ${(meta.title ?? row.title ?? row.url).slice(0, 68)}\n`
    );
  }
}

const queue = [...rows];
await Promise.all(Array.from({ length: CONCURRENCY }, () => worker(queue)));

console.log(`\n${alive} alive · ${dead.length} dead · ${done - alive - dead.length} unclear`);
if (dead.length) {
  console.log('\nGone:');
  for (const row of dead) console.log(`  ${row.title ?? ''}  ${row.url}`);
}
