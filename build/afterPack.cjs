const { execFileSync } = require("node:child_process");
const path = require("node:path");

// Ad-hoc sign the macOS .app so Apple Silicon will launch it without an Apple certificate.
// electron-builder skips signing when no cert is present, and an unsigned arm64 app is rejected by
// Gatekeeper as "damaged" (moved to Trash). A dash (-) identity is a free ad-hoc signature that
// satisfies the arm64 requirement; the app is still unnotarized, so a one-time "unidentified
// developer" prompt remains (Open Anyway / xattr).
exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== "darwin") return;
  const app = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`);
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", app], { stdio: "inherit" });
};
