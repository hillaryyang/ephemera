import { SITE_NAME } from '../../lib/config.js';

export const dynamic = 'force-dynamic';

export default async function UnlockPage({ searchParams }) {
  const { bad = '' } = await searchParams;

  return (
    <>
      <header className="masthead">
        <h1>{SITE_NAME}</h1>
      </header>

      <p className="unlock-note">This archive is private. Enter its key once and this device stays unlocked.</p>

      <form className="form unlock" method="POST" action="/api/unlock">
        <div>
          <label htmlFor="key">key</label>
          <input id="key" name="key" type="password" autoFocus required />
        </div>
        <div className="form-foot">
          <button type="submit" className="done">
            unlock
          </button>
        </div>
      </form>

      {bad ? <p className="result">That isn’t the key.</p> : null}
    </>
  );
}
