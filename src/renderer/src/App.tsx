import { useCallback, useEffect, useRef, useState } from "react";
import type { Settings, VersionSummary } from "../../shared/ipc.js";
import { PlayBar } from "./components/PlayBar.js";
import { TopBar, type View } from "./components/TopBar.js";
import { toFriendlyError, type FriendlyError } from "./errors.js";
import { isValidUsername } from "./lib/format.js";
import { AddonsScreen } from "./screens/AddonsScreen.js";
import { NotesPanel } from "./screens/NotesPanel.js";
import { PreparingPanel } from "./screens/PreparingPanel.js";
import { RunningPanel } from "./screens/RunningPanel.js";
import { WelcomeDialog } from "./screens/WelcomeDialog.js";
import { useLaunch } from "./useLaunch.js";

const save = (settings: Settings): void => void window.mcl.saveSettings(settings);

export function App(): JSX.Element {
  const [versions, setVersions] = useState<VersionSummary[]>([]);
  const [loadError, setLoadError] = useState<FriendlyError | null>(null);
  const [version, setVersion] = useState("");
  const [username, setUsername] = useState("Player");
  const [modsOn, setModsOn] = useState(false);
  const [modsCount, setModsCount] = useState<number | null>(null);
  const [view, setView] = useState<View>("play");
  const [welcome, setWelcome] = useState(false);
  const { launch, play, reset, seed } = useLaunch();
  const started = useRef(false);

  const startPlay = useCallback(
    (ver: string, name: string, fabric: boolean): void => {
      const user = name.trim();
      if (!ver || !isValidUsername(user)) return;
      save({ version: ver, username: user, fabric });
      setView("play");
      void play({ version: ver, username: user, fabric });
    },
    [play],
  );

  const loadVersions = useCallback(() => {
    setLoadError(null);
    Promise.all([window.mcl.listVersions(), window.mcl.getSettings()])
      .then(([list, settings]) => {
        setVersions(list);
        const params = new URLSearchParams(window.location.search);

        // precedence: url param (test hooks) > saved > newest installed > newest
        const wanted = params.get("v") || settings.version || "";
        const initial =
          list.find((v) => v.id === wanted)?.id ?? list.find((v) => v.installed)?.id ?? list[0]?.id ?? "";
        setVersion(initial);
        const user = params.get("u") || settings.username;
        if (user) setUsername(user);
        setModsOn(Boolean(settings.fabric));
        if (!settings.seenWelcome) setWelcome(true);

        // test hooks (unpackaged builds only, see src/main/index.ts)
        if (started.current) return;
        started.current = true;
        const progress = params.get("progress");
        const error = params.get("error");
        if (params.get("view") === "addons") setView("addons");
        if (params.get("autoplay") === "1" && initial) {
          startPlay(initial, user || "Player", Boolean(settings.fabric));
        } else if (error) {
          seed({ phase: "error", error: toFriendlyError(new Error(error)) });
        } else if (progress !== null) {
          const total = 3913;
          seed({
            phase: "preparing",
            step: "game",
            run: { version: initial, username: user || "Player", fabric: Boolean(settings.fabric) },
            progress: { game: { done: Math.round((total * Number(progress)) / 100), total } },
          });
        }
      })
      .catch((err: unknown) => setLoadError(toFriendlyError(err)));
  }, [seed, startPlay]);

  useEffect(loadVersions, [loadVersions]);

  // how many mods the selected version has (for the toggle, the status line and the steps)
  const refreshModsCount = useCallback(() => {
    if (!version) return;
    window.mcl
      .listInstalled("mod", version)
      .then((files) => setModsCount(files.length))
      .catch(() => setModsCount(null));
  }, [version]);

  useEffect(refreshModsCount, [refreshModsCount]);

  function onVersion(id: string): void {
    setVersion(id);
    save({ version: id });
    // a finished or failed run belongs to the old version
    if (launch.phase === "closed" || launch.phase === "error") reset();
  }

  function onModsOn(on: boolean): void {
    setModsOn(on);
    save({ fabric: on });
  }

  const closeWelcome = useCallback(() => {
    setWelcome(false);
    save({ seenWelcome: true });
  }, []);

  const busy = launch.phase === "preparing" || launch.phase === "running";
  const count = modsCount ?? 0;

  let content: JSX.Element;
  if (view === "addons") {
    content = (
      <AddonsScreen
        version={version}
        locked={busy}
        onChanged={refreshModsCount}
        onModsAdded={() => {
          if (!modsOn) onModsOn(true);
        }}
      />
    );
  } else if (launch.phase === "preparing") {
    content = <PreparingPanel launch={launch} modsCount={count} />;
  } else if (launch.phase === "running" || (launch.phase === "error" && launch.logs.length > 0)) {
    content = <RunningPanel launch={launch} modsCount={count} />;
  } else {
    content = <NotesPanel version={version} />;
  }

  return (
    <div className="app">
      <TopBar view={view} onView={setView} onHelp={() => setWelcome(true)} />
      <main className="main">{content}</main>
      <PlayBar
        versions={versions}
        version={version}
        onVersion={onVersion}
        username={username}
        onUsername={setUsername}
        modsOn={modsOn}
        onModsOn={onModsOn}
        modsCount={modsCount}
        launch={launch}
        loadError={loadError}
        onRetryLoad={loadVersions}
        onPlay={() => startPlay(version, username, modsOn)}
      />
      {welcome && <WelcomeDialog onClose={closeWelcome} />}
    </div>
  );
}
