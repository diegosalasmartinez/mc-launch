import { getJson, postJson } from "../net/http.js";
import { mapLimit } from "../net/pool.js";
import { chooseVersion } from "./fabricMeta.js";
import type {
  ModrinthFile,
  ModrinthProject,
  ModrinthVersion,
} from "../types/modrinth.js";

const API = "https://api.modrinth.com/v2";
const DEP_CONCURRENCY = 4;

// Modrinth wants array filters as a json-encoded query string, e.g. loaders=["fabric"]
function arrayParam(values: string[]): string {
  return encodeURIComponent(JSON.stringify(values));
}

// Project metadata (title, icon, license) barely changes, and the catalog, the installed list and the
// update check all ask for the same projects, so keep each one for the session. Failures aren't cached.
const projectCache = new Map<string, Promise<ModrinthProject>>();

export function getProject(idOrSlug: string): Promise<ModrinthProject> {
  let pending = projectCache.get(idOrSlug);
  if (!pending) {
    pending = getJson<ModrinthProject>(`${API}/project/${encodeURIComponent(idOrSlug)}`);
    pending.catch(() => projectCache.delete(idOrSlug));
    projectCache.set(idOrSlug, pending);
  }
  return pending;
}

// the version list comes back newest-first. Prefer the newest stable release over
// betas/alphas (a "latest" beta of one mod often breaks its pairing with another,
// e.g. a Sodium beta that Iris doesn't support yet). Fall back to newest if no release.
export async function getCompatibleVersion(
  idOrSlug: string,
  gameVersion: string,
  loader: string,
): Promise<ModrinthVersion | null> {
  const url =
    `${API}/project/${encodeURIComponent(idOrSlug)}/version` +
    `?loaders=${arrayParam([loader])}&game_versions=${arrayParam([gameVersion])}`;
  const versions = await getJson<ModrinthVersion[]>(url);
  return versions.find((v) => v.version_type === "release") ?? versions[0] ?? null;
}

export function primaryFile(version: ModrinthVersion): ModrinthFile | null {
  return version.files.find((f) => f.primary) ?? version.files[0] ?? null;
}

// All builds for this project + loader + game version (newest first).
export async function getVersions(
  idOrSlug: string,
  gameVersion: string,
  loader: string,
): Promise<ModrinthVersion[]> {
  const url =
    `${API}/project/${encodeURIComponent(idOrSlug)}/version` +
    `?loaders=${arrayParam([loader])}&game_versions=${arrayParam([gameVersion])}`;
  return getJson<ModrinthVersion[]>(url);
}

export async function getVersionById(id: string): Promise<ModrinthVersion> {
  return getJson<ModrinthVersion>(`${API}/version/${id}`);
}

// A mod id -> the version predicates the mod set imposes on it (each mod that depends on it contributes
// one). The newest build satisfying ALL of them is the version to install.
export type ConstraintMap = Map<string, (string | string[])[]>;

// Newest build whose own version satisfies EVERY predicate (the intersection of what the whole set
// requires of this mod — e.g. Iris asks sodium "0.6.x", so we pick 0.6.13, not the newer 0.8.x).
// Prefers releases; returns null when nothing matches (an unresolvable conflict).
export async function pickVersionForAll(
  idOrSlug: string,
  gameVersion: string,
  loader: string,
  predicates: (string | string[])[],
): Promise<ModrinthVersion | null> {
  const versions = await getVersions(idOrSlug, gameVersion, loader);
  return chooseVersion(versions, gameVersion, predicates);
}

// given file hashes (sha512), return the version each file belongs to, keyed by
// the input hash. Used to figure out which project an installed file is.
export async function versionsByHash(
  hashes: string[],
): Promise<Record<string, ModrinthVersion>> {
  if (hashes.length === 0) return {};
  return postJson<Record<string, ModrinthVersion>>(`${API}/version_files`, {
    hashes,
    algorithm: "sha512",
  });
}

export interface DepResolution {
  versions: ModrinthVersion[];
  // Required deps with no build compatible with the parent's declared range (e.g. an Iris that needs
  // sodium 0.6.x when only 0.8.x exists) — the mod shouldn't be installed with these unmet.
  conflicts: { project: string; predicate: string }[];
  // Slugs (= fabric modids for the mods we ship) of the resolved deps, so the caller knows which
  // already-installed mods this install replaces.
  slugs: string[];
}

// Resolve required deps, honoring every version range the mod set declares for each dependency
// (`constraintsOn` = the parent's own ranges merged with the already-installed mods', keyed by fabric
// modid = the dependency's slug for the mods we ship). Modrinth's dependency list only carries a project
// id, so without this we'd grab the newest build regardless of range. A pinned version_id is used
// directly; a dep with no build satisfying the constraints is reported as a conflict, not installed.
export async function resolveRequiredDeps(
  version: ModrinthVersion,
  gameVersion: string,
  loader: string,
  constraintsOn: ConstraintMap = new Map(),
): Promise<DepResolution> {
  const required = version.dependencies.filter(
    (d) => d.dependency_type === "required" && d.project_id,
  );
  const versions: ModrinthVersion[] = [];
  const conflicts: { project: string; predicate: string }[] = [];
  const slugs: string[] = [];
  await mapLimit(required, DEP_CONCURRENCY, async (dep) => {
    const project = await getProject(dep.project_id as string);
    slugs.push(project.slug);
    if (dep.version_id) {
      versions.push(await getVersionById(dep.version_id));
      return;
    }
    const predicates = constraintsOn.get(project.slug) ?? [];
    const chosen = await pickVersionForAll(dep.project_id as string, gameVersion, loader, predicates);
    if (chosen) {
      versions.push(chosen);
    } else {
      conflicts.push({ project: project.slug, predicate: formatPredicates(predicates) });
    }
  });
  return { versions, conflicts, slugs };
}

export function formatPredicates(predicates: (string | string[])[]): string {
  return predicates.map((p) => (Array.isArray(p) ? p.join(" || ") : p)).join(" and ") || "any";
}
