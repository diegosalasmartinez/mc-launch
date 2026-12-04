// 8x8 pixel icons drawn as paths, so they stay crisp at any multiple of 8px.
const PATHS = {
  check: "M6 1h1v1h1v1H7v1H6v1H5v1H4v1H3V6H2V5H1V4h1v1h1v1h1V5h1V4h1V3h1V2H6z",
  up: "M3 0h2v1h1v1h1v1h1v1H5v4H3V4H0V3h1V2h1V1h1z",
  down: "M1 2h6v1H1zM2 3h4v1H2zM3 4h2v1H3z",
  right: "M2 1h1v1h1v1h1v1h1v1H5v1H4v1H3v1H2z",
  folder: "M0 1h3v1h5v5H0z",
  external: "M4 0h4v4H7V2H6v1H5v1H4v1H3V4h1V3h1V2h1V1H4zM0 2h3v1H1v4h4V5h1v3H0z",
} as const;

export type PixelIconName = keyof typeof PATHS;

export function PixelIcon({
  name,
  size = 16,
}: {
  name: PixelIconName;
  size?: number;
}): JSX.Element {
  return (
    <svg
      className="pixel-icon"
      width={size}
      height={size}
      viewBox="0 0 8 8"
      aria-hidden="true"
    >
      <path fill="currentColor" d={PATHS[name]} />
    </svg>
  );
}
