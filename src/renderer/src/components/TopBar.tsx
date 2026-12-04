import { BrandMark } from "./BrandMark.js";

export type View = "play" | "addons";

const SECTIONS: { id: View; label: string }[] = [
  { id: "play", label: "Play" },
  { id: "addons", label: "Add-ons" },
];

export function TopBar({
  view,
  onView,
  onHelp,
}: {
  view: View;
  onView: (view: View) => void;
  onHelp: () => void;
}): JSX.Element {
  return (
    <header className="topbar">
      <div className="brand">
        <BrandMark />
        MC Launch
      </div>
      <nav className="nav" aria-label="Sections">
        {SECTIONS.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-current={view === s.id ? "page" : undefined}
            onClick={() => onView(s.id)}
          >
            {s.label}
          </button>
        ))}
      </nav>
      <button type="button" className="help" onClick={onHelp}>
        <span className="help__q" aria-hidden="true">
          ?
        </span>
        How it works
      </button>
    </header>
  );
}
