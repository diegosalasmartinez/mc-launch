import { useEffect, useRef } from "react";

const STEPS = [
  {
    title: "Pick a version and a name",
    text: "Any name works. It’s what you’re called in your worlds.",
  },
  {
    title: "Press Play",
    text: "The first time, it downloads the game and the right Java for you. That takes a few minutes.",
  },
  {
    title: "Add mods if you want",
    text: "Add-ons has hand-picked mods, shaders and resource packs that work with your version.",
  },
];

/** First-run explainer; "How it works" in the top bar opens it again. */
export function WelcomeDialog({ onClose }: { onClose: () => void }): JSX.Element {
  const okRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    okRef.current?.focus();
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="overlay">
      <div className="dialog" role="dialog" aria-modal="true" aria-labelledby="welcome-title">
        <h1 id="welcome-title" className="dialog__title">
          Welcome to MC Launch
        </h1>
        <p className="dialog__lead">
          There’s nothing to install first. Pick a name, press Play, and the launcher gets everything
          the game needs.
        </p>
        <ol className="wsteps">
          {STEPS.map((step, i) => (
            <li key={step.title}>
              <span className="wsteps__n">{i + 1}</span>
              <div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </div>
            </li>
          ))}
        </ol>
        <p className="caption dialog__note">
          Singleplayer and LAN work right away. Online servers and Realms need a Microsoft account,
          which MC Launch doesn’t support yet.
        </p>
        <div className="dialog__actions">
          {/* green: inside a modal this is the only thing to do (Play can't be pressed behind it) */}
          <button ref={okRef} type="button" className="btn btn--primary" onClick={onClose}>
            Got it
          </button>
        </div>
      </div>
    </div>
  );
}
