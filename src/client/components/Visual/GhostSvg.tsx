/** A small inline-SVG ghost. Decorative: the guide's text carries the meaning. */
export function GhostSvg({ className = '' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 48 56"
      width="40"
      height="46"
      className={`ghost-float shrink-0 ${className}`}
      focusable="false"
      aria-hidden="true"
    >
      <path
        d="M24 3 C12 3 5 12 5 24 L5 50 C5 53 8 54 10 52 L14 48 L19 53 L24 48 L29 53 L34 48 L38 52 C40 54 43 53 43 50 L43 24 C43 12 36 3 24 3 Z"
        fill="#f1f5f9"
        stroke="#cbd5e1"
        strokeWidth="1.5"
      />
      <ellipse cx="17" cy="23" rx="3" ry="4" fill="#0f172a" />
      <ellipse cx="31" cy="23" rx="3" ry="4" fill="#0f172a" />
      <path d="M19 33 C22 37 26 37 29 33" fill="none" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}
