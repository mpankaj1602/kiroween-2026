/**
 * The guiding ghost from design-ref/option-b: bone-coloured, rosy cheeks, a raised brow. Decorative: the
 * guide's text carries the meaning. It never moves by itself. Owner screens only.
 */
export function GhostSvg({ size = 46, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 52"
      width={size}
      height={Math.round((size * 52) / 48 * 100) / 100}
      className={`block shrink-0 ${className}`}
      focusable="false"
      aria-hidden="true"
    >
      <path
        d="M24 3C12.5 3 6 11.5 6 23V44C6 47 8.6 48 10.6 46.4C12.6 44.8 14.2 44.6 16.2 46.6C18.2 48.6 20.2 48.6 22.2 46.6C23.6 45.2 24.6 45.2 26 46.6C28 48.6 30 48.6 32 46.6C34 44.6 35.6 44.8 37.6 46.4C39.6 48 42 47 42 44V23C42 11.5 35.5 3 24 3Z"
        fill="#F3E9D7"
        fillOpacity=".95"
      />
      <ellipse cx="18.6" cy="22.5" rx="2.6" ry="3.4" fill="#1B1420" />
      <ellipse cx="30" cy="21.5" rx="2.6" ry="3.6" fill="#1B1420" />
      <circle cx="19.4" cy="21.3" r=".9" fill="#F3E9D7" />
      <circle cx="30.8" cy="20.2" r=".9" fill="#F3E9D7" />
      <path d="M14.5 15.6 q3 -2.2 6 -.6" stroke="#1B1420" strokeWidth="1.5" fill="none" strokeLinecap="round" />
      <ellipse cx="14.2" cy="28.4" rx="2.7" ry="1.5" fill="#E4007C" fillOpacity=".38" />
      <ellipse cx="34.2" cy="27.6" rx="2.7" ry="1.5" fill="#E4007C" fillOpacity=".38" />
      <path d="M21.6 29.4 Q25 32.4 28.2 28.8" stroke="#1B1420" strokeWidth="1.6" fill="none" strokeLinecap="round" />
    </svg>
  );
}
