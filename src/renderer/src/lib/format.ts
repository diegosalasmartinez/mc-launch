// Small text helpers for what the UI shows.

const NUMBER = new Intl.NumberFormat("en-US");

export function formatCount(n: number): string {
  return NUMBER.format(n);
}

/** "2024-08-08T12:24:45.000Z" -> "August 8, 2024" (null when unparseable) */
export function formatDate(iso: string): string | null {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

/** third-party titles sometimes carry emojis ("Jade 🔍"); the UI shows plain names */
export function stripEmoji(text: string): string {
  return text
    .replace(/\p{Extended_Pictographic}️?/gu, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/** a file name a person can read when Modrinth doesn't know the file: "my-mod-1.2.jar" -> "my-mod-1.2" */
export function fileLabel(fileName: string): string {
  return fileName.replace(/\.(jar|zip)$/i, "");
}

export function plural(n: number, one: string, many: string): string {
  return n === 1 ? one : many;
}

/** Minecraft's own rule for player names */
export function isValidUsername(name: string): boolean {
  return /^[A-Za-z0-9_]{3,16}$/.test(name);
}
