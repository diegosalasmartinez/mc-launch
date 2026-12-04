import { useEffect, useState } from "react";
import type {
  ContentType,
  ContentUpdate,
  InstalledItem,
  RecommendedItem,
} from "../../../shared/ipc.js";
import { PixelIcon } from "../components/PixelIcon.js";
import { toFriendlyError } from "../errors.js";
import { digits } from "../lib/digits.js";
import { fileLabel, stripEmoji } from "../lib/format.js";

const SEGMENTS: { id: ContentType; label: string }[] = [
  { id: "mod", label: "Mods" },
  { id: "shader", label: "Shaders" },
  { id: "resourcepack", label: "Resource packs" },
];

const COPY: Record<
  ContentType,
  { hint: string; folder: string; installed: (v: string) => string; more: (v: string) => string; browse: string }
> = {
  mod: {
    hint: "Mods load when Mods is on. Installing one turns it on for you.",
    folder: "Open mods folder",
    installed: (v) => `Installed for ${v}`,
    more: (v) => `Find more on Modrinth, download the Fabric file for ${v}, and drop it in your mods folder.`,
    browse: "https://modrinth.com/mods",
  },
  shader: {
    hint: "A shader also adds Iris and Sodium to your mods. In the game, pick it in Options > Video Settings > Shader Packs.",
    folder: "Open shaders folder",
    installed: () => "Installed shaders",
    more: () => "Download a shader pack .zip from Modrinth, keep it zipped, and drop it in your shaders folder.",
    browse: "https://modrinth.com/shaders",
  },
  resourcepack: {
    hint: "Resource packs work without mods. In the game, turn them on in Options > Resource Packs.",
    folder: "Open resource packs folder",
    installed: () => "Installed resource packs",
    more: () =>
      "Download a resource pack .zip from Modrinth, keep it zipped, and drop it in your resource packs folder.",
    browse: "https://modrinth.com/resourcepacks",
  },
};

// Modrinth calls, cached per type and version for the session; any change to a folder clears its entry.
const picksCache = new Map<string, RecommendedItem[]>();
const installedCache = new Map<string, InstalledItem[]>();
const updatesCache = new Map<string, ContentUpdate[]>();

function loadPicks(type: ContentType, version: string): Promise<RecommendedItem[]> {
  return type === "shader"
    ? window.mcl.listRecommendedShaders(version)
    : type === "resourcepack"
      ? window.mcl.listRecommendedResourcepacks(version)
      : window.mcl.listRecommendedMods(version);
}

function openFolder(type: ContentType, version: string): void {
  void (type === "shader"
    ? window.mcl.openShadersFolder()
    : type === "resourcepack"
      ? window.mcl.openResourcepacksFolder()
      : window.mcl.openModsFolder(version));
}

/** Mods, shaders and resource packs: what's installed for this version first, then the curated picks. */
export function AddonsScreen({
  version,
  locked,
  onChanged,
  onModsAdded,
}: {
  version: string;
  /** the game is preparing or running: files can't change under it */
  locked: boolean;
  /** something was installed, updated or removed */
  onChanged: () => void;
  /** a mod or shader landed: mods have to be on for it to load */
  onModsAdded: () => void;
}): JSX.Element {
  const [type, setType] = useState<ContentType>("mod");
  const copy = COPY[type];

  return (
    <section className="panel addons">
      <div className="addons__head">
        <div className="segmented" role="group" aria-label="Kind of add-on">
          {SEGMENTS.map((s) => (
            <button key={s.id} type="button" aria-pressed={type === s.id} onClick={() => setType(s.id)}>
              {s.label}
            </button>
          ))}
        </div>
        <button type="button" className="btn addons__folder" onClick={() => openFolder(type, version)}>
          <PixelIcon name="folder" size={14} />
          {copy.folder}
        </button>
      </div>
      <p className="addons__hint">{locked ? "Close Minecraft to change add-ons." : copy.hint}</p>

      {/* keyed: switching kind or version starts from a clean slate (no stale busy/error flags) */}
      <AddonsList
        key={`${type}:${version}`}
        type={type}
        version={version}
        locked={locked}
        onChanged={onChanged}
        onModsAdded={onModsAdded}
      />
    </section>
  );
}

function AddonsList({
  type,
  version,
  locked,
  onChanged,
  onModsAdded,
}: {
  type: ContentType;
  version: string;
  locked: boolean;
  onChanged: () => void;
  onModsAdded: () => void;
}): JSX.Element {
  const key = `${type}:${version}`;
  const copy = COPY[type];
  const [picks, setPicks] = useState<RecommendedItem[] | null>(picksCache.get(key) ?? null);
  const [picksFailed, setPicksFailed] = useState(false);
  const [installed, setInstalled] = useState<InstalledItem[] | null>(installedCache.get(key) ?? null);
  const [updates, setUpdates] = useState<ContentUpdate[]>(updatesCache.get(key) ?? []);
  // in-flight work, keyed by slug (installs) or file name (updates/removals)
  const [working, setWorking] = useState<Record<string, "installing" | "updating" | "removing">>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    let stale = false;
    if (!picksCache.has(key)) {
      loadPicks(type, version)
        .then((list) => {
          picksCache.set(key, list);
          if (!stale) setPicks(list);
        })
        .catch(() => {
          if (!stale) setPicksFailed(true);
        });
    }
    if (!installedCache.has(key)) {
      window.mcl
        .describeInstalled(type, version)
        .then((list) => {
          installedCache.set(key, list);
          if (!stale) setInstalled(list);
        })
        .catch(() => {
          if (!stale) setInstalled([]);
        });
    }
    if (!updatesCache.has(key)) {
      window.mcl
        .findUpdates(type, version)
        .then((list) => {
          updatesCache.set(key, list);
          if (!stale) setUpdates(list);
        })
        .catch(() => {
          // no update info: nothing to offer
        });
    }
    return () => {
      stale = true;
    };
  }, [type, version, key]);

  // after any change re-read all three: the picks' "installed" flag is project identity (a Sodium the
  // resolver downgraded to match Iris still counts), which a file-name check can't work out locally
  async function refresh(): Promise<void> {
    picksCache.delete(key);
    installedCache.delete(key);
    updatesCache.delete(key);
    const [list, files, ups] = await Promise.all([
      loadPicks(type, version).catch(() => null),
      window.mcl.describeInstalled(type, version).catch(() => null),
      window.mcl.findUpdates(type, version).catch(() => null),
    ]);
    if (list) {
      picksCache.set(key, list);
      setPicks(list);
    }
    if (files) {
      installedCache.set(key, files);
      setInstalled(files);
    }
    if (ups) {
      updatesCache.set(key, ups);
      setUpdates(ups);
    }
    onChanged();
  }

  function track(id: string, what: "installing" | "updating" | "removing" | null): void {
    setWorking((w) => {
      const next = { ...w };
      if (what) next[id] = what;
      else delete next[id];
      return next;
    });
  }

  async function install(item: RecommendedItem): Promise<void> {
    track(item.slug, "installing");
    setErrors((e) => {
      const next = { ...e };
      delete next[item.slug];
      return next;
    });
    try {
      await window.mcl.installContent(item.type, item.slug, version);
      if (type !== "resourcepack") onModsAdded();
      await refresh();
    } catch (err: unknown) {
      setErrors((e) => ({ ...e, [item.slug]: toFriendlyError(err).title }));
    } finally {
      track(item.slug, null);
    }
  }

  async function update(fileName: string): Promise<void> {
    track(fileName, "updating");
    try {
      await window.mcl.updateContent(type, version, fileName);
      await refresh();
    } catch {
      // leave it listed; the user can retry
    } finally {
      track(fileName, null);
    }
  }

  async function updateAll(): Promise<void> {
    const targets = updates.map((u) => u.oldFileName);
    targets.forEach((t) => track(t, "updating"));
    try {
      for (const target of targets) await window.mcl.updateContent(type, version, target);
    } catch {
      // partial updates still apply; the refresh shows what landed
    }
    await refresh();
    targets.forEach((t) => track(t, null));
  }

  async function remove(fileName: string): Promise<void> {
    track(fileName, "removing");
    try {
      await window.mcl.removeInstalled(type, version, fileName);
      await refresh();
    } catch {
      // leave it; the user can retry
    } finally {
      track(fileName, null);
    }
  }

  const updateFor = (fileName: string): ContentUpdate | undefined =>
    updates.find((u) => u.oldFileName === fileName);
  const updateForPick = (item: RecommendedItem): ContentUpdate | undefined =>
    item.fileName ? updates.find((u) => u.newFileName === item.fileName) : undefined;

  // updates first, then by name
  const rows = [...(installed ?? [])].sort((a, b) => {
    const ua = updateFor(a.fileName) ? 0 : 1;
    const ub = updateFor(b.fileName) ? 0 : 1;
    if (ua !== ub) return ua - ub;
    return (a.title ?? a.fileName).localeCompare(b.title ?? b.fileName);
  });
  const anyWorking = Object.keys(working).length > 0;

  return (
    <>
      <div className="section-head">
        <h3>
          {digits(copy.installed(version))}
          {installed && installed.length > 0 && (
            <span className="section-head__count">· {installed.length}</span>
          )}
        </h3>
        {updates.length > 0 && (
          <button
            type="button"
            className="btn btn--update btn--sm"
            disabled={locked || anyWorking}
            onClick={() => void updateAll()}
          >
            <PixelIcon name="up" size={12} />
            Update all ({updates.length})
          </button>
        )}
      </div>

      {installed === null ? (
        <p className="small muted">Looking at your folder…</p>
      ) : rows.length === 0 ? (
        <p className="small muted">
          {type === "mod" ? `No mods for ${version} yet.` : "Nothing installed yet."}
        </p>
      ) : (
        <ul className="installed">
          {rows.map((item) => {
            const up = updateFor(item.fileName);
            const busy = working[item.fileName];
            return (
              <li key={item.fileName} title={item.fileName}>
                {item.iconUrl ? (
                  <img className="installed__icon" src={item.iconUrl} alt="" />
                ) : (
                  <span className="installed__icon" />
                )}
                <span className="installed__name">
                  {item.title ? stripEmoji(item.title) : fileLabel(item.fileName)}
                </span>
                <span className="installed__version">
                  {up ? (
                    <>
                      {up.oldVersion ?? item.version} <b>→ {up.newVersion ?? fileLabel(up.newFileName)}</b>
                    </>
                  ) : (
                    item.version
                  )}
                </span>
                <span className="installed__actions">
                  {up && (
                    <button
                      type="button"
                      className="btn btn--update btn--sm"
                      disabled={locked || Boolean(busy)}
                      onClick={() => void update(item.fileName)}
                    >
                      <PixelIcon name="up" size={12} />
                      {busy === "updating" ? "Updating…" : "Update"}
                    </button>
                  )}
                  <button
                    type="button"
                    className="link link--danger"
                    disabled={locked || Boolean(busy)}
                    onClick={() => void remove(item.fileName)}
                  >
                    {busy === "removing" ? "Removing…" : "Remove"}
                  </button>
                </span>
              </li>
            );
          })}
        </ul>
      )}

      <div className="section-head">
        <h3>Picked for you</h3>
      </div>

      {picks === null ? (
        <p className="small muted">
          {picksFailed ? "Couldn’t load the picks. Are you offline?" : digits(`Finding picks for ${version}…`)}
        </p>
      ) : (
        <div className="cards">
          {picks.map((item) => {
            const up = updateForPick(item);
            const busy = working[item.slug] ?? (up ? working[up.oldFileName] : undefined);
            const failed = errors[item.slug];
            return (
              <div className="card" key={item.slug}>
                {item.iconUrl ? (
                  <img className="card__icon" src={item.iconUrl} alt="" />
                ) : (
                  <span className="card__icon" />
                )}
                <h3>{stripEmoji(item.title)}</h3>
                <p className="card__blurb">{item.blurb}</p>
                {failed && <p className="card__error">{failed}</p>}
                <div className="card__actions">
                  {!item.compatible ? (
                    <span className="caption">Not available for {version}</span>
                  ) : busy ? (
                    <button type="button" className="btn btn--sm" disabled>
                      {busy === "installing" ? "Installing…" : busy === "updating" ? "Updating…" : "Removing…"}
                    </button>
                  ) : up ? (
                    <button
                      type="button"
                      className="btn btn--update btn--sm"
                      disabled={locked}
                      onClick={() => void update(up.oldFileName)}
                    >
                      <PixelIcon name="up" size={12} />
                      Update
                    </button>
                  ) : item.installed ? (
                    <span className="badge">
                      <PixelIcon name="check" size={14} />
                      Installed
                    </span>
                  ) : (
                    <button
                      type="button"
                      className={`btn btn--sm ${failed ? "btn--update" : "btn--install"}`}
                      disabled={locked}
                      onClick={() => void install(item)}
                    >
                      {failed ? "Retry" : "Install"}
                    </button>
                  )}
                  <a className="link" href={item.pageUrl}>
                    Modrinth page
                    <PixelIcon name="external" size={10} />
                  </a>
                </div>
              </div>
            );
          })}
          {/* the picks plus this card stay an even grid: span both columns when it would hang alone */}
          <div className={`card card--more${picks.length % 2 === 0 ? " card--wide" : ""}`}>
            <h3>Something else?</h3>
            <p className="card__blurb">{copy.more(version)}</p>
            <div className="card__actions">
              <a className="btn btn--sm" href={copy.browse}>
                Browse Modrinth
                <PixelIcon name="external" size={12} />
              </a>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
