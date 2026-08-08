import AddForm from './AddForm.js';
import { SITE_NAME } from '../../lib/config.js';
import { allTags } from '../../lib/db.js';

export const dynamic = 'force-dynamic';

export default async function AddPage({ searchParams }) {
  const { url = '', title = '', note = '' } = await searchParams;

  return (
    <>
      <header className="masthead">
        <h1>
          <a href="/">{SITE_NAME}</a>
        </h1>
      </header>

      <AddForm
        initialUrl={url}
        initialTitle={title}
        initialNote={note}
        allTags={(await allTags()).map((t) => t.tag)}
      />
    </>
  );
}
