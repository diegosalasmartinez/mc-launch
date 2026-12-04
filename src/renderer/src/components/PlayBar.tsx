import type { ReactNode } from "react";
import type { LaunchStep, VersionSummary } from "../../../shared/ipc.js";
import type { FriendlyError } from "../errors.js";
import { isValidUsername, plural } from "../lib/format.js";
import type { LaunchState } from "../useLaunch.js";
import { PixelIcon } from "./PixelIcon.js";

const STEP_STATUS: Record<LaunchStep, string> = {
  checks: "Checking your connection and disk space…",
  game: "Downloading the game files…",
  mods: "Setting up mods…",
  java: "Setting up Java…",
  launch: "Starting Minecraft…",
};

export function PlayBar({
  versions,
  version,
  onVersion,
  username,
  onUsername,
  modsOn,
  onModsOn,
  modsCount,
  launch,
  loadError,
  onRetryLoad,
  onPlay,
}: {
  versions: VersionSummary[];
  version: string;
  onVersion: (id: string) => void;
  username: string;
  onUsername: (name: string) => void;
  modsOn: boolean;
  onModsOn: (on: boolean) => void;
  /** mods installed for the selected version (null while unknown) */
  modsCount: number | null;
  launch: LaunchState;
  /** the version list itself failed to load */
  loadError: FriendlyError | null;
  onRetryLoad: () => void;
  onPlay: () => void;
}): JSX.Element {
  const busy = launch.phase === "preparing" || launch.phase === "running";
  const name = username.trim();
  const nameOk = isValidUsername(name);
  const selected = versions.find((v) => v.id === version);
  const installed = versions.filter((v) => v.installed);
  const others = versions.filter((v) => !v.installed);

  const label =
    launch.phase === "preparing"
      ? "PREPARING"
      : launch.phase === "running"
        ? "PLAYING"
        : launch.phase === "error"
          ? "TRY AGAIN"
          : "PLAY";

  const error = launch.phase === "error" ? launch.error : loadError;

  return (
    <footer className="playbar">
      {error && (
        <div className="banner" role="alert">
          <div className="banner__text">
            <strong>{error.title}</strong>
            <span>{error.hint}</span>
          </div>
          {loadError && launch.phase !== "error" && (
            <button type="button" className="btn" onClick={onRetryLoad}>
              Try again
            </button>
          )}
        </div>
      )}

      <label className="field">
        Version
        <span className="control select playbar__version">
          <span>{version || "…"}</span>
          {selected?.installed && <span className="select__tag">Installed</span>}
          <PixelIcon name="down" size={12} />
          <select
            aria-label="Version"
            value={version}
            disabled={busy || versions.length === 0}
            onChange={(e) => onVersion(e.target.value)}
          >
            {installed.length > 0 ? (
              <>
                <optgroup label="Installed">
                  {installed.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.id}
                    </option>
                  ))}
                </optgroup>
                <optgroup label="Other versions">
                  {others.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.id}
                    </option>
                  ))}
                </optgroup>
              </>
            ) : (
              versions.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.id}
                </option>
              ))
            )}
          </select>
        </span>
      </label>

      <label className="field">
        Name
        <span
          className={`control playbar__name${name && !nameOk ? " control--invalid" : ""}`}
        >
          <input
            value={username}
            disabled={busy}
            maxLength={16}
            placeholder="Steve"
            autoComplete="off"
            autoCorrect="off"
            autoCapitalize="off"
            spellCheck={false}
            enterKeyHint="go"
            onChange={(e) => onUsername(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && nameOk && !busy) onPlay();
            }}
          />
        </span>
      </label>

      <button
        type="button"
        role="switch"
        aria-checked={modsOn}
        className="switch"
        disabled={busy}
        onClick={() => onModsOn(!modsOn)}
      >
        <span className="switch__track" />
        <span>
          <strong>Mods {modsOn ? "on" : "off"}</strong>
          {modsCount !== null &&
            ` · ${modsCount === 0 ? "none installed" : `${modsCount} installed`}`}
        </span>
      </button>

      <button
        type="button"
        className={`play${label.length > 6 ? " play--long" : ""}`}
        disabled={busy || !version || !nameOk}
        onClick={onPlay}
      >
        {label}
      </button>

      {!error && (
        <Status
          launch={launch}
          version={selected}
          modsCount={modsOn ? (modsCount ?? 0) : 0}
          name={name}
          nameOk={nameOk}
          loading={versions.length === 0}
        />
      )}
    </footer>
  );
}

function Status({
  launch,
  version,
  modsCount,
  name,
  nameOk,
  loading,
}: {
  launch: LaunchState;
  version: VersionSummary | undefined;
  modsCount: number;
  name: string;
  nameOk: boolean;
  loading: boolean;
}): JSX.Element {
  let invalid = false;
  let content: ReactNode;

  if (launch.phase === "preparing") {
    content = <strong>{STEP_STATUS[launch.step]}</strong>;
  } else if (launch.phase === "running") {
    content = <strong>Minecraft is running.</strong>;
  } else if (!name) {
    invalid = true;
    content = <strong>Type a name to play.</strong>;
  } else if (!nameOk) {
    invalid = true;
    content = (
      <>
        <strong>That name won’t work.</strong> Use 3 to 16 letters, numbers or _.
      </>
    );
  } else if (launch.phase === "closed") {
    content = (
      <>
        <strong>Minecraft closed.</strong> Press Play to jump back in.
      </>
    );
  } else if (loading || !version) {
    content = "Loading versions…";
  } else if (!version.installed) {
    content = (
      <>
        <strong>Ready.</strong> {version.id} downloads the first time you press Play.
      </>
    );
  } else if (modsCount > 0) {
    content = (
      <>
        <strong>Ready.</strong> {version.id} and its {modsCount} {plural(modsCount, "mod", "mods")}{" "}
        {plural(modsCount, "is", "are")} downloaded.
      </>
    );
  } else {
    content = (
      <>
        <strong>Ready.</strong> {version.id} is downloaded.
      </>
    );
  }

  return (
    <div className={`status${invalid ? " status--invalid" : ""}`} aria-live="polite">
      {content}
    </div>
  );
}
