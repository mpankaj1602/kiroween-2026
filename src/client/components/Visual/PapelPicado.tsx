/**
 * Papel picado strip for the top of owner screens (never the release portal). Ported from
 * design-ref/option-b: 34×26 flags on a sagging string, two alternating cut patterns, four colours.
 * Decorative and still.
 */

/** Flag outline with a zigzag hem, then the cut-outs (evenodd makes them holes). */
const HEM = 'M0 0 L34 0 L34 23 L31.17 26 L28.33 23 L25.5 26 L22.67 23 L19.83 26 L17 23 L14.17 26 L11.33 23 L8.5 26 L5.67 23 L2.83 26 L0 23 Z';
const CORNERS =
  'M4.08 3.06 L5.44 4.42 L4.08 5.78 L2.72 4.42 Z M29.92 3.06 L31.28 4.42 L29.92 5.78 L28.56 4.42 Z' +
  ' M5.78 21.84 a1.02 1.02 0 1 0 2.04 0 a1.02 1.02 0 1 0 -2.04 0 Z M10.88 21.84 a1.02 1.02 0 1 0 2.04 0 a1.02 1.02 0 1 0 -2.04 0 Z' +
  ' M15.98 21.84 a1.02 1.02 0 1 0 2.04 0 a1.02 1.02 0 1 0 -2.04 0 Z M21.08 21.84 a1.02 1.02 0 1 0 2.04 0 a1.02 1.02 0 1 0 -2.04 0 Z' +
  ' M26.18 21.84 a1.02 1.02 0 1 0 2.04 0 a1.02 1.02 0 1 0 -2.04 0 Z';
const ROSETTE =
  'M14.45 10.92 a2.55 2.55 0 1 0 5.1 0 a2.55 2.55 0 1 0 -5.1 0 Z M20.78 14.32 a2.11 2.11 0 1 0 4.22 0 a2.11 2.11 0 1 0 -4.22 0 Z' +
  ' M14.89 17.72 a2.11 2.11 0 1 0 4.22 0 a2.11 2.11 0 1 0 -4.22 0 Z M9 14.32 a2.11 2.11 0 1 0 4.22 0 a2.11 2.11 0 1 0 -4.22 0 Z' +
  ' M9 7.52 a2.11 2.11 0 1 0 4.22 0 a2.11 2.11 0 1 0 -4.22 0 Z M14.89 4.12 a2.11 2.11 0 1 0 4.22 0 a2.11 2.11 0 1 0 -4.22 0 Z' +
  ' M20.78 7.52 a2.11 2.11 0 1 0 4.22 0 a2.11 2.11 0 1 0 -4.22 0 Z';
const DIAMONDS =
  'M17 6.84 L21.08 10.92 L17 15 L12.92 10.92 Z M24.48 9.39 L26.01 10.92 L24.48 12.45 L22.95 10.92 Z' +
  ' M22.29 14.68 L23.82 16.21 L22.29 17.74 L20.76 16.21 Z M17 16.87 L18.53 18.4 L17 19.93 L15.47 18.4 Z' +
  ' M11.71 14.68 L13.24 16.21 L11.71 17.74 L10.18 16.21 Z M9.52 9.39 L11.05 10.92 L9.52 12.45 L7.99 10.92 Z' +
  ' M11.71 4.1 L13.24 5.63 L11.71 7.16 L10.18 5.63 Z M17 1.91 L18.53 3.44 L17 4.97 L15.47 3.44 Z' +
  ' M22.29 4.1 L23.82 5.63 L22.29 7.16 L20.76 5.63 Z';
const PATTERNS = [`${HEM} ${ROSETTE} ${CORNERS}`, `${HEM} ${DIAMONDS} ${CORNERS}`];
const COLOURS = ['#E4007C', '#F2A31B', '#7FD1C7', '#F3E9D7'];

/** One swag of the string is 8 flags (352 px): the drop and tilt of each flag along it. */
const DROP = [3.22, 5.38, 7.02, 7.89, 7.87, 6.96, 5.29, 3.12];
const TILT = [3, 2.53, 1.68, 0.57, -0.63, -1.73, -2.56, -3.01];
const PITCH = 44;
const SWAG = 352;
const WIDTH = 1936;
const FLAGS = Math.ceil(WIDTH / PITCH);

const STRING = Array.from({ length: Math.ceil(WIDTH / SWAG) }, (_, i) => `M${i * SWAG} 3 Q${i * SWAG + SWAG / 2} 15 ${(i + 1) * SWAG} 3`).join(' ');

export function PapelPicado({ height = 36 }: { height?: number }) {
  return (
    <svg
      aria-hidden="true"
      focusable="false"
      viewBox={`0 0 ${WIDTH} 36`}
      width="100%"
      height={height}
      preserveAspectRatio="xMinYMin slice"
      className="block"
    >
      <path d={STRING} fill="none" stroke="#C7B8A4" strokeOpacity=".55" strokeWidth="1" />
      {Array.from({ length: FLAGS }, (_, i) => (
        <g key={i} transform={`translate(${6 + i * PITCH} ${DROP[i % 8]}) rotate(${TILT[i % 8]} 17 0)`}>
          <path d={PATTERNS[i % 2]} fill={COLOURS[i % 4]} fillOpacity="0.84" fillRule="evenodd" />
          <path d="M0 1.6 H34" stroke="#1B1420" strokeOpacity=".35" strokeWidth="1" />
        </g>
      ))}
    </svg>
  );
}
