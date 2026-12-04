export interface VersionSummary {
  id: string;
  type: string;
  releaseTime: string;
  /** client jar + version json are already on disk */
  installed: boolean;
}

export interface PlayOptions {
  version: string;
  username: string;
  /** launch with the Fabric mod loader */
  fabric?: boolean;
}

export interface Settings {
  username?: string;
  version?: string;
  fabric?: boolean;
  /** set once the first-run welcome is dismissed */
  seenWelcome?: boolean;
}

export interface PlayResult {
  exitCode: number;
}

export type ContentType = "mod" | "shader" | "resourcepack";

/** a curated mod/shader, enriched with live metadata from Modrinth */
export interface RecommendedItem {
  slug: string;
  type: ContentType;
  /** editorial one-liner on why it's recommended */
  blurb: string;
  title: string;
  description: string;
  iconUrl: string | null;
  pageUrl: string;
  license: string | null;
  /** a build exists for the requested Minecraft version */
  compatible: boolean;
  /** its files are already present on disk */
  installed: boolean;
  /** primary file name of the compatible build (used to match/uninstall), if any */
  fileName: string | null;
}

export interface InstallResult {
  /** filenames written or skipped, for a friendly summary */
  files: string[];
}

/** an installed file with a newer build available */
export interface ContentUpdate {
  oldFileName: string;
  newFileName: string;
  /** human version numbers ("0.116.15"), when Modrinth knows them */
  oldVersion: string | null;
  newVersion: string | null;
}

/** an installed file, identified on Modrinth by its hash when possible */
export interface InstalledItem {
  fileName: string;
  /** null when the file isn't on Modrinth or Modrinth is unreachable */
  title: string | null;
  iconUrl: string | null;
  version: string | null;
}

/** the steps a launch goes through, in order (mods only when launching with Fabric) */
export type LaunchStep = "checks" | "game" | "mods" | "java" | "launch";

export interface ReleaseNotes {
  version: string;
  title: string;
  imageUrl: string | null;
  /** article body html, urls already absolutized */
  bodyHtml: string;
  date: string;
}

export type ProgressEvent =
  | { kind: "step"; step: LaunchStep; message: string }
  | { kind: "assets"; done: number; total: number }
  | { kind: "java"; done: number; total: number }
  | { kind: "launched"; message: string }
  | { kind: "log"; line: string }
  | { kind: "exit"; code: number };

export const IPC = {
  listVersions: "launcher:listVersions",
  getReleaseNotes: "launcher:getReleaseNotes",
  getSettings: "launcher:getSettings",
  saveSettings: "launcher:saveSettings",
  openModsFolder: "launcher:openModsFolder",
  openShadersFolder: "launcher:openShadersFolder",
  openResourcepacksFolder: "launcher:openResourcepacksFolder",
  listRecommendedMods: "launcher:listRecommendedMods",
  listRecommendedShaders: "launcher:listRecommendedShaders",
  listRecommendedResourcepacks: "launcher:listRecommendedResourcepacks",
  installContent: "launcher:installContent",
  listInstalled: "launcher:listInstalled",
  describeInstalled: "launcher:describeInstalled",
  removeInstalled: "launcher:removeInstalled",
  findUpdates: "launcher:findUpdates",
  updateContent: "launcher:updateContent",
  play: "launcher:play",
  progress: "launcher:progress",
} as const;

export interface LauncherApi {
  listVersions(): Promise<VersionSummary[]>;
  getReleaseNotes(version: string): Promise<ReleaseNotes | null>;
  getSettings(): Promise<Settings>;
  saveSettings(settings: Settings): Promise<void>;
  openModsFolder(version: string): Promise<void>;
  openShadersFolder(): Promise<void>;
  openResourcepacksFolder(): Promise<void>;
  listRecommendedMods(version: string): Promise<RecommendedItem[]>;
  listRecommendedShaders(version: string): Promise<RecommendedItem[]>;
  listRecommendedResourcepacks(version: string): Promise<RecommendedItem[]>;
  installContent(
    type: ContentType,
    slug: string,
    version: string,
  ): Promise<InstallResult>;
  /** filenames currently present in the version's mods folder (or shaderpacks) */
  listInstalled(type: ContentType, version: string): Promise<string[]>;
  /** the same files with their Modrinth name, icon and version (a network call; falls back to names) */
  describeInstalled(type: ContentType, version: string): Promise<InstalledItem[]>;
  removeInstalled(
    type: ContentType,
    version: string,
    fileName: string,
  ): Promise<void>;
  /** installed files that have a newer build available */
  findUpdates(type: ContentType, version: string): Promise<ContentUpdate[]>;
  updateContent(
    type: ContentType,
    version: string,
    oldFileName: string,
  ): Promise<void>;
  play(opts: PlayOptions): Promise<PlayResult>;
  /** returns an unsubscribe function */
  onProgress(cb: (event: ProgressEvent) => void): () => void;
}
