import yauzl from "yauzl";

export interface FabricMeta {
  id: string;
  version: string;
  depends: Record<string, string | string[]>;
  breaks: Record<string, string | string[]>;
}

// Read a mod jar's fabric.mod.json — the authoritative source of its dependency version ranges, which
// the Modrinth API does not expose (its dependencies only carry a project id, not a version predicate).
// Resolves to null if the jar has no readable fabric.mod.json.
export function readFabricMeta(jarPath: string): Promise<FabricMeta | null> {
  return new Promise((resolve) => {
    yauzl.open(jarPath, { lazyEntries: true }, (err, zip) => {
      if (err || !zip) return resolve(null);
      const finish = (v: FabricMeta | null) => {
        zip.close();
        resolve(v);
      };
      zip.on("entry", (entry) => {
        if (entry.fileName !== "fabric.mod.json") {
          zip.readEntry();
          return;
        }
        zip.openReadStream(entry, (e, stream) => {
          if (e || !stream) return finish(null);
          const chunks: Buffer[] = [];
          stream.on("data", (c: Buffer) => chunks.push(c));
          stream.on("error", () => finish(null));
          stream.on("end", () => {
            try {
              const j = JSON.parse(Buffer.concat(chunks).toString("utf8"));
              finish({
                id: j.id ?? "",
                version: j.version ?? "",
                depends: j.depends ?? {},
                breaks: j.breaks ?? {},
              });
            } catch {
              finish(null);
            }
          });
        });
      });
      zip.on("end", () => resolve(null));
      zip.on("error", () => resolve(null));
      zip.readEntry();
    });
  });
}

// Pull a mod's own version (e.g. "0.6.13") out of a Modrinth version_number, which usually embeds the
// game version — e.g. "mc1.21.1-0.6.13-fabric" or "1.8.8+mc1.21.1". Strip the game version first (so we
// don't mistake it for the mod version), then take the first x.y(.z) token.
export function extractSemver(versionNumber: string, gameVersion: string): string | null {
  const stripped = versionNumber.split(gameVersion).join(" ");
  const m = stripped.match(/(\d+)\.(\d+)(?:\.(\d+))?/);
  return m ? `${m[1]}.${m[2]}.${m[3] ?? "0"}` : null;
}

function compare(a: string, b: string): number {
  const pa = a.split(".").map((n) => parseInt(n, 10) || 0);
  const pb = b.split(".").map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const d = (pa[i] ?? 0) - (pb[i] ?? 0);
    if (d !== 0) return d < 0 ? -1 : 1;
  }
  return 0;
}

// Does `version` (e.g. "0.6.13") satisfy one Fabric-style token: ">=0.6.0", "<0.7", "0.6.x", "0.6",
// "~0.6.3", "^0.6.0", "*"?
function satisfiesToken(version: string, token: string): boolean {
  token = token.trim();
  if (token === "" || token === "*") return true;
  const m = token.match(/^(>=|<=|>|<|\^|~|=)?\s*(.+)$/);
  if (!m) return false;
  const op = m[1] ?? "=";
  const rhs = (m[2] ?? "").trim();

  // A partial/wildcard version with no comparison operator ("0.6.x", "0.6.*", "0.6") locks to that
  // major.minor (or major), the common way mods pin a compatible line — e.g. Iris's "sodium": ["0.6.x"].
  if (op === "=" && (/[x*]/i.test(rhs) || /^\d+(\.\d+)?$/.test(rhs))) {
    const base = rhs.replace(/\.?[x*]/gi, "");
    const bp = base.split(".").filter(Boolean).map((n) => parseInt(n, 10));
    const vp = version.split(".").map((n) => parseInt(n, 10));
    if (bp.length >= 2) return vp[0] === bp[0] && vp[1] === bp[1];
    if (bp.length === 1) return vp[0] === bp[0];
    return true;
  }

  const rv = extractSemver(rhs, "") ?? rhs;
  const c = compare(version, rv);
  switch (op) {
    case ">=":
      return c >= 0;
    case "<=":
      return c <= 0;
    case ">":
      return c > 0;
    case "<":
      return c < 0;
    case "~": {
      const p = rv.split(".").map((n) => parseInt(n, 10) || 0);
      const vp = version.split(".").map((n) => parseInt(n, 10) || 0);
      return c >= 0 && vp[0] === p[0] && vp[1] === p[1];
    }
    case "^": {
      const p = rv.split(".").map((n) => parseInt(n, 10) || 0);
      const vp = version.split(".").map((n) => parseInt(n, 10) || 0);
      if (c < 0) return false;
      return p[0] === 0 ? vp[0] === 0 && vp[1] === p[1] : vp[0] === p[0];
    }
    default:
      return c === 0;
  }
}

// A Fabric `depends` value is a string or an array of predicates (OR). Each predicate can be several
// space-separated tokens (AND, e.g. ">=0.6.0 <0.7.0"). Absent predicate = anything goes.
export function satisfies(version: string, predicate: string | string[] | undefined): boolean {
  if (predicate == null) return true;
  const alternatives = Array.isArray(predicate) ? predicate : [predicate];
  return alternatives.some((p) =>
    p
      .trim()
      .split(/\s+/)
      .every((tok) => satisfiesToken(version, tok)),
  );
}

export interface InstalledMod {
  id: string;
  version: string;
  breaks: Record<string, string | string[]>;
}

// Would adding `newMod` create a hard incompatibility (a fabric "breaks" that matches), in either
// direction? Mods in `replacing` are ignored — this install is swapping their old version for a fresh
// one (e.g. installing Iris downgrades an installed Sodium 0.8.x to 0.6.x, so the old Sodium's break
// against Iris is about to disappear and must not block the install). Returns a message, or null if OK.
export function breakConflict(
  newMod: { id: string; version: string; breaks: Record<string, string | string[]> },
  replacing: Set<string>,
  installed: InstalledMod[],
): string | null {
  const others = installed.filter((m) => !replacing.has(m.id) && m.id !== newMod.id);
  for (const [modid, pred] of Object.entries(newMod.breaks)) {
    const m = others.find((x) => x.id === modid && satisfies(x.version, pred));
    if (m) return `"${newMod.id}" is incompatible with the installed ${m.id} ${m.version}.`;
  }
  for (const m of others) {
    if (m.breaks[newMod.id] != null && satisfies(newMod.version, m.breaks[newMod.id])) {
      return `The installed ${m.id} ${m.version} is incompatible with "${newMod.id}".`;
    }
  }
  return null;
}

// From a newest-first list of candidate builds, pick the newest whose own version satisfies EVERY
// predicate (the intersection of what the whole mod set requires of this mod). Prefers releases, then
// falls back to any build. Returns null when nothing satisfies the constraints. Pure — the unit of the
// resolver that's testable without the network.
export function chooseVersion<T extends { version_number: string; version_type: string }>(
  candidates: T[],
  gameVersion: string,
  predicates: (string | string[])[],
): T | null {
  const releases = candidates.filter((c) => c.version_type === "release");
  const pool = releases.length > 0 ? releases : candidates;
  for (const c of pool) {
    const sem = extractSemver(c.version_number, gameVersion);
    if (sem && predicates.every((p) => satisfies(sem, p))) return c;
  }
  return null;
}
