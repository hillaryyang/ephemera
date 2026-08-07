'use client';

import { useEffect, useState } from 'react';

// The colours themselves live in globals.css — this only knows the names.
export const THEMES = ['ochre', 'ink', 'moss', 'slate', 'clay'];

export default function ThemePicker() {
  const [theme, setTheme] = useState('ochre');
  const [open, setOpen] = useState(false);

  // layout.js already put the saved theme on <html>; match it.
  useEffect(() => {
    setTheme(document.documentElement.dataset.theme || 'ochre');
  }, []);

  function choose(name) {
    document.documentElement.dataset.theme = name; // instant
    document.cookie = `theme=${name}; path=/; max-age=31536000; samesite=lax`;
    setTheme(name);
    setOpen(false);
  }

  return (
    <span className="theme-picker">
      <button
        type="button"
        className="theme-dot"
        aria-label="colour"
        title="colour"
        onClick={() => setOpen(!open)}
      />
      {open && (
        <>
          <span className="menu-backdrop" onClick={() => setOpen(false)} />
          <span className="theme-menu">
            {THEMES.map((name) => (
              <button
                key={name}
                type="button"
                data-swatch={name}
                className={name === theme ? 'swatch on' : 'swatch'}
                aria-label={name}
                title={name}
                onClick={() => choose(name)}
              />
            ))}
          </span>
        </>
      )}
    </span>
  );
}
