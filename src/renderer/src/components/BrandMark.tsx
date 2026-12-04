// The MC Launch mark: an original 16x16 block (grass over dirt) with a play triangle.
// Flat colors on purpose: it must not read as Mojang's grass texture.
export function BrandMark(): JSX.Element {
  return (
    <svg viewBox="0 0 16 16" aria-hidden="true" shapeRendering="crispEdges">
      <rect width="16" height="16" fill="#000" />
      <rect x="1" y="1" width="14" height="14" fill="#6b4a2b" />
      <rect x="1" y="1" width="14" height="4" fill="#5fa83c" />
      <rect x="1" y="1" width="14" height="1" fill="#86cc5a" />
      <rect x="1" y="5" width="2" height="1" fill="#5fa83c" />
      <rect x="13" y="5" width="2" height="2" fill="#5fa83c" />
      <rect x="1" y="14" width="14" height="1" fill="#4e3420" />
      <path d="M6 6h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-1z" fill="#fff7e6" />
    </svg>
  );
}
