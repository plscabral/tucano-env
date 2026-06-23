// Tucano brand marks (inline SVG so they stay crisp and theme-independent).
// Tucano Env's accent is the brand emerald (#11A06B); the secondary glyph is a
// key (user-secrets) rather than DB's cylinder.

/** The mark alone (toucan + key) in brand teal — for the TopBar, heroes & empty states. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" className={className} aria-hidden>
      <g fill="#11A06B">
        <circle cx="43" cy="72" r="25" />
        <path d="M52 52 C 82 47,108 54,122 70 C 125 73,122 78,116 77 C 100 80,84 82,66 84 C 60 78,54 62,52 52 Z" />
      </g>
      <circle cx="38" cy="63" r="4.3" fill="#FBFBF8" />
      <path
        d="M63 68 C 84 69,100 71,111 73"
        fill="none"
        stroke="#FBFBF8"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      {/* Key glyph — the user-secrets motif. */}
      <g stroke="#11A06B" strokeWidth="4.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="104" cy="20" r="9" />
        <path d="M104 29 V44" />
        <path d="M104 37 H114" />
        <path d="M104 41 H110" />
      </g>
    </svg>
  );
}

/** Full app icon: rounded teal square with the toucan + key mark. */
export function LogoApp({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 128 128" className={className} aria-hidden>
      <rect x="0" y="0" width="128" height="128" rx="30.72" ry="30.72" fill="#11A06B" />
      <g transform="translate(26 26) scale(0.58)">
        <g fill="#FBFBF8">
          <circle cx="43" cy="72" r="25" />
          <path d="M52 52 C 82 47,108 54,122 70 C 125 73,122 78,116 77 C 100 80,84 82,66 84 C 60 78,54 62,52 52 Z" />
        </g>
        <circle cx="38" cy="63" r="4.3" fill="#11A06B" />
        <g stroke="#FBFBF8" strokeWidth="4.4" fill="none" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="104" cy="20" r="9" />
          <path d="M104 29 V44" />
          <path d="M104 37 H114" />
          <path d="M104 41 H110" />
        </g>
      </g>
    </svg>
  );
}
