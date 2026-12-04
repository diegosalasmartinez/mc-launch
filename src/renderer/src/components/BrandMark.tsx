import { brandRuns } from "../../../shared/brandMark.js";

// computed once: the pixel map never changes at runtime
const RUNS = brandRuns();

/** The MC Launch mark (pixel data in src/shared/brandMark.ts, shared with the app icon). */
export function BrandMark(): JSX.Element {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
      {RUNS.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.width} height={1} fill={r.color} />
      ))}
    </svg>
  );
}
