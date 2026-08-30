import { getJson, postJson } from "../net/http.js";
import { mapLimit } from "../net/pool.js";
import { extractSemver, satisfies } from "./fabricMeta.js";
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

export async function getProject(slug: string): Promise<ModrinthProject> {
  return getJson<ModrinthProject>(`${API}/project/${encodeURIComponent(slug)}`);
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

// Newest build whose own version satisfies the Fabric predicate (e.g. Iris asks for sodium "0.6.x",
// so among Sodium's 1.21.1 builds we pick 0.6.13, not the newer-but-incompatible 0.8.x). Prefers
// releases; returns null when nothing matches (an unresolvable conflict).
export async function pickVersionFor(
  idOrSlug: string,
  gameVersion: string,
  loader: string,
  predicate: string | string[],
): Promise<ModrinthVersion | null> {
  const versions = await getVersions(idOrSlug, gameVersion, loader);
  const releases = versions.filter((v) => v.version_type === "release");
  const pool = releases.length > 0 ? releases : versions;
  for (const v of pool) {
    const sem = extractSemver(v.version_number, gameVersion);
    if (sem && satisfies(sem, predicate)) return v;
  }
  return null;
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

// given file hashes (sha512), return the latest version matching loader + game
// version for each, keyed by the input hash. Hashes with no match are omitted.
export async function latestVersionsByHash(
  hashes: string[],
  loader: string,
  gameVersion: string,
): Promise<Record<string, ModrinthVersion>> {
  if (hashes.length === 0) return {};
  return postJson<Record<string, ModrinthVersion>>(
    `${API}/version_files/update`,
    {
      hashes,
      algorithm: "sha512",
      loaders: [loader],
      game_versions: [gameVersion],
    },
  );
}

export interface DepResolution {
  versions: ModrinthVersion[];
  // Required deps with no build compatible with the parent's declared range (e.g. an Iris that needs
  // sodium 0.6.x when only 0.8.x exists) — the mod shouldn't be installed with these unmet.
  conflicts: { project: string; predicate: string }[];
}

// Resolve required deps, honoring the version range the PARENT declares for each in its fabric.mod.json
// (Modrinth's dependency list only carries a project id, not a range). A pinned version_id is fetched
// directly; a dep the parent constrains is resolved to the newest build satisfying that range; an
// unconstrained dep falls back to the newest compatible build. Embedded/optional deps are skipped.
export async function resolveRequiredDeps(
  version: ModrinthVersion,
  gameVersion: string,
  loader: string,
  parentDepends: Record<string, string | string[]> = {},
): Promise<DepResolution> {
  const required = version.dependencies.filter(
    (d) => d.dependency_type === "required" && d.project_id,
  );
  const versions: ModrinthVersion[] = [];
  const conflicts: { project: string; predicate: string }[] = [];
  await mapLimit(required, DEP_CONCURRENCY, async (dep) => {
    if (dep.version_id) {
      versions.push(await getVersionById(dep.version_id));
      return;
    }
    const project = await getProject(dep.project_id as string);
    // The parent keys its ranges by fabric modid, which is the dependency's slug for the mods we ship.
    const predicate = parentDepends[project.slug];
    if (predicate == null) {
      const v = await getCompatibleVersion(dep.project_id as string, gameVersion, loader);
      if (v) versions.push(v);
      return;
    }
    const chosen = await pickVersionFor(dep.project_id as string, gameVersion, loader, predicate);
    if (chosen) {
      versions.push(chosen);
    } else {
      conflicts.push({
        project: project.slug,
        predicate: Array.isArray(predicate) ? predicate.join(" || ") : predicate,
      });
    }
  });
  return { versions, conflicts };
}
