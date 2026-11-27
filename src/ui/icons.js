/* =========================================================================
   Hand-drawn icon set
   -------------------------------------------------------------------------
   UI glyphs are inline SVG so they inherit currentColor and stay crisp in
   the single-file build. The nigiri crest, tutorial hand and mouse pointer
   are illustrated rather than stock shapes.
   ========================================================================= */

const svg = (body, viewBox = "0 0 24 24", extra = "") =>
  '<svg class="icon" viewBox="' + viewBox + '" aria-hidden="true" focusable="false" ' + extra + ">" + body + "</svg>";

export const ICONS = {
  play: svg('<path d="M8.5 5.5c0-1.1 1.2-1.8 2.2-1.2l9.1 6.2c.9.6.9 2 0 2.6l-9.1 6.2c-1 .7-2.2 0-2.2-1.2z" fill="currentColor" stroke="none"/>'),
  pause: svg('<rect x="6.5" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.9" y="5" width="3.6" height="14" rx="1.2" fill="currentColor" stroke="none"/>'),
  chapters: svg('<path d="M5.5 4.5h9.2a2 2 0 0 1 2 2v11.2a1.8 1.8 0 0 0 1.8 1.8H7.6a2.1 2.1 0 0 1-2.1-2.1z"/><path d="M5.5 16.9h10.9"/><path d="M9 8.3h4.6M9 11.2h4.6"/>'),
  info: svg('<circle cx="12" cy="12" r="8.6"/><path d="M12 10.6v5.2"/><circle cx="12" cy="7.9" r=".9" fill="currentColor" stroke="none"/>'),
  share: svg('<circle cx="6.2" cy="12" r="2.3"/><circle cx="17.6" cy="6.3" r="2.3"/><circle cx="17.6" cy="17.7" r="2.3"/><path d="M8.3 10.9 15.5 7.4M8.3 13.1l7.2 3.5"/>'),
  gear: svg('<path d="M12 8.4a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z"/><path d="M19.4 13.8c.1-.6.1-1.2 0-1.8l1.7-1.3-1.8-3.1-2 .8c-.5-.4-1-.7-1.6-.9L15.4 5h-3.6l-.3 2.5c-.6.2-1.1.5-1.6.9l-2-.8-1.8 3.1 1.7 1.3c-.1.6-.1 1.2 0 1.8l-1.7 1.3 1.8 3.1 2-.8c.5.4 1 .7 1.6.9l.3 2.5h3.6l.3-2.5c.6-.2 1.1-.5 1.6-.9l2 .8 1.8-3.1z"/>'),
  music: svg('<path d="M9.2 17.4V6.2l8-1.7v10.9"/><circle cx="6.7" cy="17.7" r="2.5"/><circle cx="14.7" cy="15.9" r="2.5"/>'),
  sound: svg('<path d="M4.5 9.4h3.1L12 5.6v12.8l-4.4-3.8H4.5z"/><path d="M15.1 9a4.3 4.3 0 0 1 0 6M17.7 6.5a8 8 0 0 1 0 11"/>'),
  muted: svg('<path d="M4.5 9.4h3.1L12 5.6v12.8l-4.4-3.8H4.5z"/><path d="m15.5 9.5 5 5M20.5 9.5l-5 5"/>'),
  home: svg('<path d="M4 11.2 12 4l8 7.2"/><path d="M6.2 9.8v9.4h11.6V9.8"/><path d="M10 19.2v-5.1h4v5.1"/>'),
  back: svg('<path d="M19 12H5"/><path d="m10.5 6.5-5.5 5.5 5.5 5.5"/>'),
  close: svg('<path d="m6 6 12 12M18 6 6 18"/>'),
  clock: svg('<circle cx="12" cy="12.6" r="7.8"/><path d="M12 8.2v4.7l3.1 1.9"/><path d="M9.2 3.4h5.6"/>'),
  turns: svg('<rect x="4" y="7.2" width="10.2" height="13" rx="1.8" transform="rotate(-8 4 7.2)"/><rect x="9.8" y="4.2" width="10.2" height="13" rx="1.8"/><path d="M13.2 9.2h3.4M13.2 12.4h3.4"/>'),
  trophy: svg('<path d="M8 4.5h8v4.2a4 4 0 0 1-8 0z"/><path d="M8 5.4H5.2v1.8a3 3 0 0 0 3 3M16 5.4h2.8v1.8a3 3 0 0 1-3 3"/><path d="M12 12.7v3.6M8.6 19.5h6.8M9.6 16.3h4.8v3.2H9.6z"/>'),
  star: svg('<path d="m12 3.7 2.5 5.1 5.6.8-4.1 4 1 5.6-5-2.6-5 2.6 1-5.6-4.1-4 5.6-.8z" fill="currentColor" stroke="none"/>', "0 0 24 24"),
  lock: svg('<rect x="5.4" y="10.2" width="13.2" height="9.8" rx="2.4"/><path d="M8.4 10.2V8a3.6 3.6 0 0 1 7.2 0v2.2"/><circle cx="12" cy="15" r="1.2" fill="currentColor" stroke="none"/>'),
  crown: svg('<path d="m4.2 8.2 4 3 3.8-5.6 3.8 5.6 4-3-1.6 10.1H5.8z"/><path d="M7 20.2h10"/><circle cx="4.2" cy="8.2" r="1" fill="currentColor" stroke="none"/><circle cx="19.8" cy="8.2" r="1" fill="currentColor" stroke="none"/>'),
  flame: svg('<path d="M12 3.4c.4 3.1-2.6 4.6-2.6 7.4 0 1.2.7 2 1.7 2 .8 0 1.4-.6 1.6-1.5 1.6 1.5 2.7 3.1 2.7 4.9A4.9 4.9 0 0 1 12 21a5.3 5.3 0 0 1-5.3-5.3c0-4.3 4-6.3 5.3-12.3Z"/><path d="M12 16.2c.9.8 1.4 1.5 1.4 2.4A1.5 1.5 0 0 1 12 20a1.5 1.5 0 0 1-1.4-1.4c0-.9.5-1.6 1.4-2.4Z"/>'),
  sparkle: svg('<path d="M12 3.8c.6 3.8 2.4 5.6 6.2 6.2-3.8.6-5.6 2.4-6.2 6.2-.6-3.8-2.4-5.6-6.2-6.2 3.8-.6 5.6-2.4 6.2-6.2Z"/><path d="M18.6 15.2c.3 1.8 1.2 2.7 3 3-1.8.3-2.7 1.2-3 3-.3-1.8-1.2-2.7-3-3 1.8-.3 2.7-1.2 3-3Z"/>'),
  copy: svg('<rect x="8.4" y="8.4" width="10.4" height="11.2" rx="2"/><path d="M15.6 8.4V6.2a2 2 0 0 0-2-2H6.2a2 2 0 0 0-2 2v8.4a2 2 0 0 0 2 2h2.2"/>'),
  download: svg('<path d="M12 4.2v10.4"/><path d="m7.8 10.8 4.2 4.2 4.2-4.2"/><path d="M4.8 18.6h14.4"/>'),
  check: svg('<path d="m5 12.4 4.4 4.4L19.4 6.8"/>'),
  chevronRight: svg('<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>'),
  chevronLeft: svg('<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>'),
  eye: svg('<path d="M2.6 12S6 6.4 12 6.4 21.4 12 21.4 12 18 17.6 12 17.6 2.6 12 2.6 12Z"/><circle cx="12" cy="12" r="2.8"/>'),
  lantern: svg('<path d="M9.4 9.4h5.2v10.2H9.4z"/><path d="M12 3.4c.9 1.3 1.8 2.2 1.8 3.2A1.8 1.8 0 0 1 12 8.4a1.8 1.8 0 0 1-1.8-1.8c0-1 .9-1.9 1.8-3.2Z"/>'),
  users: svg('<circle cx="9" cy="8.4" r="3.1"/><path d="M3.4 19.2c0-3.1 2.5-5.2 5.6-5.2s5.6 2.1 5.6 5.2"/><path d="M15.6 5.8a3 3 0 0 1 0 5.7M17 14.4c2.1.4 3.6 2.2 3.6 4.8"/>'),
  bulb: svg('<path d="M9.2 16.8h5.6"/><path d="M10 19.4h4"/><path d="M8.2 13.4a5.6 5.6 0 1 1 7.6 0c-.9.8-1.4 1.8-1.4 3.4h-4.8c0-1.6-.5-2.6-1.4-3.4Z"/>'),
};

const NIGIRI = `
<svg class="nigiri-mark" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="hm-nigiri" cx="38%" cy="34%" r="76%">
      <stop offset="0" stop-color="#ffab8a"/>
      <stop offset=".5" stop-color="#ff7e6b"/>
      <stop offset="1" stop-color="#c94f3f"/>
    </radialGradient>
    <linearGradient id="hm-stem" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff6e2"/>
      <stop offset="1" stop-color="#e8d2ac"/>
    </linearGradient>
    <radialGradient id="hm-glow" cx="50%" cy="50%" r="50%">
      <stop offset="0" stop-color="#ffe9a3" stop-opacity=".95"/>
      <stop offset="1" stop-color="#ff9a2e" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <ellipse cx="32" cy="36" rx="26" ry="22" fill="url(#hm-glow)" opacity=".3"/>
  <ellipse cx="32" cy="49" rx="21" ry="7" fill="#1f3a4d" stroke="#122532" stroke-width="1.4"/>
  <ellipse cx="32" cy="47.6" rx="21" ry="6" fill="#2b5266"/>
  <path d="M17 36c0-6 6.6-10 15-10s15 4 15 10c0 5.4-6.6 9-15 9s-15-3.6-15-9Z" fill="url(#hm-stem)" stroke="#8a6b3f" stroke-width="1.3"/>
  <path d="M14.5 30.5c0-7.5 8-12.5 17.5-12.5s17.5 5 17.5 12.5c0 2.6-1.6 4.6-4.4 5.9-3.4 1.6-8 2.4-13.1 2.4s-9.7-.9-13.1-2.4c-2.8-1.3-4.4-3.3-4.4-5.9Z" fill="url(#hm-nigiri)" stroke="#7e2f22" stroke-width="1.4"/>
  <path d="M20 22.4c3.4 3.2 6.6 6 10 8.8M28 19.2c2.8 3.6 5.8 7 9 10M37.6 19.6c2 3 4 6 6.4 8.6" stroke="#ffe0d2" stroke-width="2.2" stroke-linecap="round" opacity=".85" fill="none"/>
  <ellipse cx="24" cy="23.4" rx="4.6" ry="2.1" fill="#ffd0be" opacity=".55" transform="rotate(-24 24 23.4)"/>
  <circle cx="45.4" cy="27.4" r="2.6" fill="#1c2b33" stroke="#0e1a20" stroke-width=".8"/>
  <circle cx="44.7" cy="26.6" r=".8" fill="#8fd8c6"/>
</svg>`;

export const NIGIRI_SVG = NIGIRI;

export const CREST_WINGS = `
<svg viewBox="0 0 460 150" aria-hidden="true" focusable="false" class="crest-wings">
  <defs>
    <linearGradient id="hm-gold-line" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#8a632a" stop-opacity="0"/>
      <stop offset=".28" stop-color="#d6a74e"/>
      <stop offset=".5" stop-color="#ffe5a1"/>
      <stop offset=".72" stop-color="#d6a74e"/>
      <stop offset="1" stop-color="#8a632a" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <g fill="none" stroke="url(#hm-gold-line)" stroke-width="2" stroke-linecap="round">
    <path d="M230 110c-24-2-44-12-58-28-9-11-18-24-32-30 3 12 1 22-6 30 13 5 22 13 27 24 7 15 22 25 42 28"/>
    <path d="M230 110c24-2 44-12 58-28 9-11 18-24 32-30-3 12-1 22 6 30-13 5-22 13-27 24-7 15-22 25-42 28"/>
    <path d="M176 55c-9 8-13 18-11 29M284 55c9 8 13 18 11 29"/>
    <path d="M144 52c-8 3-14 9-17 17M316 52c8 3 14 9 17 17"/>
    <path d="M210 118c5-6 12-9 20-9s15 3 20 9"/>
  </g>
  <g fill="#f2c977">
    <path d="M230 96l5 9-5 6-5-6z"/>
    <circle cx="230" cy="70" r="3.2"/>
    <circle cx="159" cy="44" r="2"/>
    <circle cx="301" cy="44" r="2"/>
  </g>
</svg>`;

export const DIVIDER = `
<svg class="divider-svg" viewBox="0 0 420 30" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="hm-divider" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#c99a45" stop-opacity="0"/>
      <stop offset=".22" stop-color="#c99a45"/>
      <stop offset=".5" stop-color="#ffe6a8"/>
      <stop offset=".78" stop-color="#c99a45"/>
      <stop offset="1" stop-color="#c99a45" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <path d="M6 15h160" stroke="url(#hm-divider)" stroke-width="1.2"/>
  <path d="M254 15h160" stroke="url(#hm-divider)" stroke-width="1.2"/>
  <path d="M210 5l7 7 10-2 4 5-4 5-10-2-7 7-7-7-10 2-4-5 4-5 10 2z" fill="none" stroke="#e8c273" stroke-width="1.3"/>
  <circle cx="210" cy="15" r="2.4" fill="#ffe6a8"/>
  <circle cx="182" cy="15" r="1.5" fill="#d6a74e"/>
  <circle cx="238" cy="15" r="1.5" fill="#d6a74e"/>
</svg>`;

export const GUIDE_HAND = `
<svg class="guide-hand" viewBox="0 0 140 190" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="hm-skin" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="#ffe2c6"/>
      <stop offset=".5" stop-color="#f1bf98"/>
      <stop offset="1" stop-color="#c98460"/>
    </linearGradient>
    <linearGradient id="hm-sleeve" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#5a2038"/>
      <stop offset=".6" stop-color="#341222"/>
      <stop offset="1" stop-color="#1a0810"/>
    </linearGradient>
    <linearGradient id="hm-cuff" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#6d4a1f"/>
      <stop offset=".5" stop-color="#f0cc7f"/>
      <stop offset="1" stop-color="#6d4a1f"/>
    </linearGradient>
    <filter id="hm-hand-shadow" x="-40%" y="-30%" width="180%" height="180%">
      <feDropShadow dx="0" dy="7" stdDeviation="7" flood-color="#000000" flood-opacity=".55"/>
    </filter>
  </defs>
  <g filter="url(#hm-hand-shadow)">
    <path d="M33 151c5-13 19-21 35-21s31 8 37 21l8 39H26z" fill="url(#hm-sleeve)" stroke="#15070c" stroke-width="3"/>
    <path d="M35 154c16-7 52-7 68 0" fill="none" stroke="url(#hm-cuff)" stroke-width="4"/>
    <path d="M36 162c14-5 48-5 62 0" fill="none" stroke="#b98a44" stroke-width="1.4" opacity=".7"/>
    <path d="M55 78l3-51c0-10 5-18 12-17 8 1 11 10 10 21l-2 50h14c10 0 18 7 19 17l1 12c3 3 4 8 1 12l-2 4c3 4 2 9-1 12l-5 4c2 5 0 10-5 13l-6 3c1 6-3 10-9 10H71c-11 0-21-6-27-15l-12-18c-5-7-3-16 4-20l13-8 4-25z" fill="url(#hm-skin)" stroke="#5c2c1b" stroke-width="3" stroke-linejoin="round"/>
    <path d="M63 28c-1-6 1-12 6-14" fill="none" stroke="#ffd7b5" stroke-width="3" opacity=".65" stroke-linecap="round"/>
    <path d="M58 80c7-4 17-3 25 2" fill="none" stroke="#d79a72" stroke-width="2" stroke-linecap="round" opacity=".75"/>
    <path d="M91 88c7-1 13 2 15 8" fill="none" stroke="#c98762" stroke-width="2" stroke-linecap="round"/>
    <path d="M94 109c6 0 10 3 11 8" fill="none" stroke="#c98762" stroke-width="2" stroke-linecap="round"/>
    <path d="M88 124c6 1 9 4 9 9" fill="none" stroke="#c98762" stroke-width="2" stroke-linecap="round"/>
    <path d="M49 102c-6 1-10 5-10 10 0 5 4 8 10 7" fill="none" stroke="#b9704e" stroke-width="2" stroke-linecap="round"/>
    <path d="M48 99c-8-3-16 3-17 12-1 8 5 13 14 12" fill="url(#hm-skin)" stroke="#5c2c1b" stroke-width="2.6"/>
    <path d="M77 79c-2 1-4 2-5 4" fill="none" stroke="#b9704e" stroke-width="1.6" opacity=".7"/>
  </g>
</svg>`;

export const GUIDE_CURSOR = `
<svg class="guide-cursor" viewBox="0 0 90 120" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="hm-cursor-fill" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#3a1a28"/>
      <stop offset="1" stop-color="#12070c"/>
    </linearGradient>
    <filter id="hm-cursor-glow" x="-40%" y="-40%" width="180%" height="180%">
      <feDropShadow dx="0" dy="3" stdDeviation="5" flood-color="#ffb45e" flood-opacity=".5"/>
    </filter>
  </defs>
  <g filter="url(#hm-cursor-glow)">
    <path d="M18 8 18 92l20-20 14 33 16-7-14-32 28-3z" fill="url(#hm-cursor-fill)" stroke="#f0ca7a" stroke-width="3.2" stroke-linejoin="round"/>
    <path d="M25 22v48" stroke="#f7dfa6" stroke-width="1.4" opacity=".5" stroke-linecap="round"/>
    <circle cx="70" cy="20" r="2.2" fill="#ffe6a8"/>
    <circle cx="78" cy="34" r="1.4" fill="#d6a74e"/>
  </g>
</svg>`;
