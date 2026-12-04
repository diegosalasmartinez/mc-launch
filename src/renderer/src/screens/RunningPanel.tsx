import { useEffect, useRef, useState } from "react";
import { PixelIcon } from "../components/PixelIcon.js";
import { plural } from "../lib/format.js";
import type { LaunchState } from "../useLaunch.js";

/** While the game runs (and after a crash): who is playing, and the game's log. */
export function RunningPanel({
  launch,
  modsCount,
}: {
  launch: LaunchState;
  modsCount: number;
}): JSX.Element {
  const [showLog, setShowLog] = useState(true);
  const [copied, setCopied] = useState(false);
  const logRef = useRef<HTMLPreElement>(null);
  const crashed = launch.phase === "error";
  const run = launch.run;

  // follow the newest line
  useEffect(() => {
    const el = logRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [launch.logs, showLog]);

  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1500);
    return () => clearTimeout(t);
  }, [copied]);

  const mods = run?.fabric && modsCount > 0 ? `, with ${modsCount} ${plural(modsCount, "mod", "mods")}` : "";

  return (
    <section className="panel run">
      {/* after a crash the banner already says what happened; this panel is about the session and its log */}
      <h2>{crashed ? "Your last session" : "Minecraft is running"}</h2>
      {run && (
        <p className="run__who">
          {crashed ? "You were playing" : "Playing"} {run.version} as {run.username}
          {mods}.
        </p>
      )}
      <p className="small run__hint">
        {crashed ? "The game log below may say why it closed." : "Close the game to come back here."}
      </p>

      <div className="run__logbar">
        <button
          type="button"
          className="link"
          aria-expanded={showLog}
          onClick={() => setShowLog((v) => !v)}
        >
          <PixelIcon name={showLog ? "down" : "right"} size={12} />
          {showLog ? "Hide game log" : "Show game log"}
        </button>
        <button
          type="button"
          className="link"
          disabled={launch.logs.length === 0}
          onClick={() => {
            void navigator.clipboard.writeText(launch.logs.join("\n")).then(() => setCopied(true));
          }}
        >
          {copied ? "Copied" : "Copy log"}
        </button>
      </div>
      {showLog && (
        <pre className="log" ref={logRef}>
          {launch.logs.length > 0 ? launch.logs.join("\n") : "Waiting for the game to say something…"}
        </pre>
      )}
    </section>
  );
}
