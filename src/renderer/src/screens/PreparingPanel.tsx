import type { LaunchStep } from "../../../shared/ipc.js";
import { PixelIcon } from "../components/PixelIcon.js";
import { digits } from "../lib/digits.js";
import { formatCount, plural } from "../lib/format.js";
import type { LaunchState, Progress } from "../useLaunch.js";

/** The launch steps, shown while Play gets everything ready. */
export function PreparingPanel({
  launch,
  modsCount,
}: {
  launch: LaunchState;
  modsCount: number;
}): JSX.Element {
  const version = launch.run?.version ?? "";
  const withMods = launch.run?.fabric ?? false;

  const steps: { id: LaunchStep; label: string; progress?: Progress | undefined; unit?: string }[] = [
    { id: "checks", label: "Check your connection and disk space" },
    { id: "game", label: "Download the game files", progress: launch.progress.game, unit: "files" },
    ...(withMods
      ? [
          {
            id: "mods" as const,
            label:
              modsCount > 0
                ? `Set up your ${modsCount} ${plural(modsCount, "mod", "mods")}`
                : "Set up mod support",
          },
        ]
      : []),
    { id: "java", label: "Set up Java", progress: launch.progress.java, unit: "files" },
    { id: "launch", label: "Start Minecraft" },
  ];
  const current = Math.max(
    0,
    steps.findIndex((s) => s.id === launch.step),
  );

  return (
    <section className="panel prep" aria-live="polite">
      <h2>{digits(`Getting ${version} ready`)}</h2>
      <p className="small prep__sub">
        This only takes a while the first time. After that, Play starts in seconds.
      </p>
      <ol className="steps">
        {steps.map((step, i) => {
          const state = i < current ? "done" : i === current ? "now" : "next";
          const p = state === "now" ? step.progress : undefined;
          const pct = p && p.total > 0 ? Math.round((p.done / p.total) * 100) : null;
          return (
            <li key={step.id} className={`step step--${state}`}>
              <span className="step__mark">
                {state === "done" && <PixelIcon name="check" size={16} />}
              </span>
              <span>{step.label}</span>
              <span className="step__count">
                {p && `${formatCount(p.done)} of ${formatCount(p.total)}`}
              </span>
              {pct !== null && (
                <div
                  className="meter"
                  role="progressbar"
                  aria-label={step.label}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={pct}
                >
                  <div className="meter__fill" style={{ width: `${pct}%` }} />
                  <span className="meter__pct">{pct}%</span>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
