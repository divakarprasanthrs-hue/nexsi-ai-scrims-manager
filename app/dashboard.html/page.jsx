'use client';
import { useEffect } from 'react';
import '@fontsource-variable/manrope/index.css';
import '@fontsource/barlow-condensed/latin-700.css';

export default function Dashboard() {
  useEffect(() => {
    import('../../studio/main.js').catch(() => {
      const status = document.getElementById('loading');
      if (status)
        status.textContent =
          'Could not open the workspace. Check your connection and reload.';
    });
  }, []);
  return (
    <>
      <link rel="stylesheet" href="/studio.css" />
      <div id="app">
        <p className="pad" id="loading">
          Opening NEXSI…
        </p>
      </div>
      <dialog id="modal" />
      <div id="toast" role="status" />
    </>
  );
}
