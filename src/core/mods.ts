import path from "node:path";
import { access, readdir, rm } from "node:fs/promises";
import type { GamePaths } from "../config/paths.js";
import { downloadVerified, sha512OfFile } from "../net/download.js";
import { extractSemver, readFabricMeta, satisfies } from "./fabricMeta.js";
import { mapLimit } from "../net/pool.js";
import {
  formatPredicates,
  getCompatibleVersion,
  latestVersionsByHash,
  pickVersionForAll,
  primaryFile,
  resolveRequiredDeps,
  versionsByHash,
  type ConstraintMap,
} from "./modrinth.js";
import type { ModrinthVersion } from "../types/modrinth.js";

const DOWNLOAD_CONCURRENCY = 8;

// Fabric mods declare the "fabric" loader; shaderpacks declare the "iris" shader
// loader; resource packs declare the "minecraft" loader.
export const FABRIC_LOADER = "fabric";
export const SHADER_LOADER = "iris";
export const RESOURCEPACK_LOADER = "minecraft";

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

// every jar/zip currently sitting in `dir` (sorted). missing dir -> empty list.
export async function listInstalledFiles(dir: string): Promise<string[]> {
  try {
    const entries = await readdir(dir, { withFileTypes: true });
    return entries
      .filter(
        (e) =>
          e.isFile() &&
          (e.name.endsWith(".jar") || e.name.endsWith(".zip")),
      )
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b));
  } catch {
    return [];
  }
}

// delete a single file from `dir`. basename-only, so it can't escape the folder.
export async function removeInstalledFile(
  dir: string,
  fileName: string,
): Promise<void> {
  await rm(path.join(dir, path.basename(fileName)), { force: true });
}

export interface ModUpdate {
  /** the installed file that's out of date */
  oldFileName: string;
  /** the newer file to download */
  newFileName: string;
  url: string;
  sha1?: string;
}

// hash every installed file, ask Modrinth for the latest build matching this
// loader + game version, and report the ones whose primary file differs.
export async function detectUpdates(
  dir: string,
  loader: string,
  gameVersion: string,
): Promise<ModUpdate[]> {
  const files = await listInstalledFiles(dir);
  const hashed = await mapLimit(files, DOWNLOAD_CONCURRENCY, async (file) => ({
    file,
    hash: await sha512OfFile(path.join(dir, file)),
  }));
  const valid = hashed.filter(
    (h): h is { file: string; hash: string } => h.hash !== null,
  );
  if (valid.length === 0) return [];

  const latest = await latestVersionsByHash(
    valid.map((v) => v.hash),
    loader,
    gameVersion,
  );

  const updates: ModUpdate[] = [];
  for (const { file, hash } of valid) {
    const version = latest[hash];
    if (!version) continue; // unknown file, or no build for this version
    // don't push people from a stable build onto a beta/alpha "latest"
    if (version.version_type !== "release") continue;
    const primary = primaryFile(version);
    if (!primary?.hashes.sha512) continue;
    if (primary.hashes.sha512 !== hash) {
      updates.push({
        oldFileName: file,
        newFileName: primary.filename,
        url: primary.url,
        ...(primary.hashes.sha1 ? { sha1: primary.hashes.sha1 } : {}),
      });
    }
  }
  return updates;
}

// download the newer file, then drop the old one (unless same name -> overwritten)
export async function applyUpdate(
  dir: string,
  update: ModUpdate,
): Promise<void> {
  await downloadVerified({
    url: update.url,
    dest: path.join(dir, update.newFileName),
    ...(update.sha1 ? { sha1: update.sha1 } : {}),
  });
  if (update.oldFileName !== update.newFileName) {
    await removeInstalledFile(dir, update.oldFileName);
  }
}

// has this version's primary file already been written into `dir`?
export async function isInstalled(
  version: ModrinthVersion,
  dir: string,
): Promise<boolean> {
  const file = primaryFile(version);
  if (!file) return false;
  return fileExists(path.join(dir, file.filename));
}

// remove any installed file that's a different build of a project we're about to
// install, so we never end up with two versions of the same mod (the classic
// Fabric "duplicate mod" / mismatched Sodium crash).
async function removeStaleProjectFiles(
  destDir: string,
  projectIds: Set<string>,
  keepNames: Set<string>,
): Promise<void> {
  const existing = (await listInstalledFiles(destDir)).filter(
    (f) => !keepNames.has(f),
  );
  if (existing.length === 0) return;

  const hashed = await mapLimit(existing, DOWNLOAD_CONCURRENCY, async (f) => ({
    file: f,
    hash: await sha512OfFile(path.join(destDir, f)),
  }));
  const valid = hashed.filter(
    (h): h is { file: string; hash: string } => h.hash !== null,
  );
  if (valid.length === 0) return;

  const byHash = await versionsByHash(valid.map((v) => v.hash));
  for (const { file, hash } of valid) {
    const version = byHash[hash];
    if (version && projectIds.has(version.project_id)) {
      await removeInstalledFile(destDir, file);
    }
  }
}

async function downloadPrimaryFiles(
  versions: ModrinthVersion[],
  destDir: string,
  onProgress?: (done: number, total: number) => void,
): Promise<string[]> {
  const entries = versions
    .map((v) => ({ projectId: v.project_id, file: primaryFile(v) }))
    .filter(
      (e): e is { projectId: string; file: NonNullable<typeof e.file> } =>
        e.file !== null,
    );

  const keepNames = new Set(entries.map((e) => e.file.filename));
  const projectIds = new Set(entries.map((e) => e.projectId));
  await removeStaleProjectFiles(destDir, projectIds, keepNames);

  let done = 0;
  await mapLimit(entries, DOWNLOAD_CONCURRENCY, async ({ file }) => {
    await downloadVerified({
      url: file.url,
      dest: path.join(destDir, file.filename),
      ...(file.hashes.sha1 ? { sha1: file.hashes.sha1 } : {}),
    });
    done++;
    onProgress?.(done, entries.length);
  });
  return entries.map((e) => e.file.filename);
}

interface InstalledMod {
  id: string;
  version: string;
  breaks: Record<string, string | string[]>;
}

// Read every installed jar's fabric.mod.json to learn what the CURRENT set requires: the version
// ranges other mods put on each mod id (so a new install respects them regardless of order), plus each
// mod's incompatibilities. Jars we can't read are skipped.
async function collectConstraints(
  modsDir: string,
): Promise<{ dependsOn: ConstraintMap; installed: InstalledMod[] }> {
  const dependsOn: ConstraintMap = new Map();
  const installed: InstalledMod[] = [];
  for (const file of await listInstalledFiles(modsDir)) {
    if (!file.endsWith(".jar")) continue;
    const meta = await readFabricMeta(path.join(modsDir, file));
    if (!meta) continue;
    installed.push({ id: meta.id, version: meta.version, breaks: meta.breaks });
    for (const [modid, pred] of Object.entries(meta.depends)) {
      dependsOn.set(modid, [...(dependsOn.get(modid) ?? []), pred]);
    }
  }
  return { dependsOn, installed };
}

// Install a Fabric mod plus its required deps, choosing versions that satisfy the WHOLE mod set (the
// mod's own ranges and those of the already-installed mods) so conflicts resolve regardless of install
// order — e.g. adding Sodium while Iris is present picks Sodium 0.6.x, not the newest 0.8.x. Refuses
// (and installs nothing) when the combination is genuinely incompatible.
export async function installMod(
  paths: GamePaths,
  mcVersion: string,
  slug: string,
  onProgress?: (done: number, total: number) => void,
): Promise<string[]> {
  const modsDir = paths.modsDir(mcVersion);
  const constraints = await collectConstraints(modsDir);

  // Pick this mod's version honoring what the already-installed mods require of it (keyed by slug =
  // fabric modid for the mods we ship).
  const onSelf = constraints.dependsOn.get(slug) ?? [];
  const version = await pickVersionForAll(slug, mcVersion, FABRIC_LOADER, onSelf);
  if (!version) {
    throw new Error(
      onSelf.length > 0
        ? `No build of "${slug}" for Minecraft ${mcVersion} fits the installed mods (they need ${slug} ${formatPredicates(onSelf)}).`
        : `"${slug}" has no Fabric build for Minecraft ${mcVersion}.`,
    );
  }
  const file = primaryFile(version);
  if (!file) {
    throw new Error(`"${slug}" has no downloadable file`);
  }

  // Download the mod so we can read its real ranges + incompatibilities from fabric.mod.json.
  await removeStaleProjectFiles(
    modsDir,
    new Set([version.project_id]),
    new Set([file.filename]),
  );
  const jarPath = path.join(modsDir, file.filename);
  await downloadVerified({
    url: file.url,
    dest: jarPath,
    ...(file.hashes.sha1 ? { sha1: file.hashes.sha1 } : {}),
  });
  const meta = await readFabricMeta(jarPath);
  const selfVersion = meta?.version || extractSemver(version.version_number, mcVersion) || "";

  // Refuse mutually-incompatible combinations (fabric.mod.json "breaks"), in either direction, and
  // don't leave the jar behind.
  for (const [modid, pred] of Object.entries(meta?.breaks ?? {})) {
    const blocked = constraints.installed.find((m) => m.id === modid && satisfies(m.version, pred));
    if (blocked) {
      await rm(jarPath, { force: true });
      throw new Error(`"${slug}" is incompatible with the installed ${modid} ${blocked.version}.`);
    }
  }
  if (meta && selfVersion) {
    const blocker = constraints.installed.find(
      (m) => m.breaks[meta.id] != null && satisfies(selfVersion, m.breaks[meta.id]),
    );
    if (blocker) {
      await rm(jarPath, { force: true });
      throw new Error(`The installed ${blocker.id} ${blocker.version} is incompatible with "${slug}".`);
    }
  }

  // Merge this mod's own ranges into the set, then resolve its required deps against the whole set.
  const constraintsOn: ConstraintMap = new Map(constraints.dependsOn);
  for (const [modid, pred] of Object.entries(meta?.depends ?? {})) {
    constraintsOn.set(modid, [...(constraintsOn.get(modid) ?? []), pred]);
  }
  const { versions: deps, conflicts } = await resolveRequiredDeps(
    version,
    mcVersion,
    FABRIC_LOADER,
    constraintsOn,
  );
  if (conflicts.length > 0) {
    const detail = conflicts.map((c) => `${c.project} (${c.predicate})`).join(", ");
    await rm(jarPath, { force: true });
    throw new Error(
      `"${slug}" needs ${detail}, but no compatible build exists for Minecraft ${mcVersion}.`,
    );
  }

  const depNames = await downloadPrimaryFiles(deps, modsDir, onProgress);
  return [file.filename, ...depNames];
}

// shaders need Iris (which pulls the exact Sodium build it's compatible with via
// its own dependency — don't install Sodium separately, or we'd grab a mismatched
// "latest" Sodium). The shaderpack .zip then goes (unextracted) into shaderpacks/.
export async function installShader(
  paths: GamePaths,
  mcVersion: string,
  slug: string,
  onProgress?: (done: number, total: number) => void,
): Promise<string[]> {
  await installMod(paths, mcVersion, "iris");

  const version = await getCompatibleVersion(slug, mcVersion, SHADER_LOADER);
  if (!version) {
    throw new Error(`"${slug}" has no build for Minecraft ${mcVersion}`);
  }
  return downloadPrimaryFiles([version], paths.shaderpacksDir, onProgress);
}

// resource packs are a single .zip dropped into resourcepacks/ — no deps, no mods.
export async function installResourcepack(
  paths: GamePaths,
  mcVersion: string,
  slug: string,
  onProgress?: (done: number, total: number) => void,
): Promise<string[]> {
  const version = await getCompatibleVersion(
    slug,
    mcVersion,
    RESOURCEPACK_LOADER,
  );
  if (!version) {
    throw new Error(
      `"${slug}" has no resource pack build for Minecraft ${mcVersion}`,
    );
  }
  return downloadPrimaryFiles([version], paths.resourcepacksDir, onProgress);
}
