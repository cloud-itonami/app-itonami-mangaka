// Builds the Android APK for arm64 devices and x86_64 PCs: a debug APK, or with --release the unsigned release APK
// (signed on the release host, never here).
//   node scripts/android-apk.mts [--release]
// Requires: Android SDK + NDK 27, JDK 21, Rust targets aarch64-linux-android and x86_64-linux-android.
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const app = fileURLToPath(new URL("../", import.meta.url));
const outputs = "src-tauri/gen/android/app/build/outputs/apk";
const manifest = join(app, "src-tauri/gen/android/app/src/main/AndroidManifest.xml");

/** Both are needed: an APK with arm64 code only does not start on an x86_64 PC (AWAI-4687). */
export const TARGETS = ["aarch64", "x86_64"] as const;

export function apkPlan(release: boolean): { args: string[]; apk: string } {
  return {
    args: ["android", "build", ...(release ? [] : ["--debug"]), "--apk", ...TARGETS.flatMap((t) => ["--target", t]), "--ci"],
    apk: join(app, outputs, release ? "universal/release/app-universal-release-unsigned.apk" : "universal/debug/app-universal-debug.apk"),
  };
}

const newest = (dir: string): string => {
  const last = readdirSync(dir).sort((a, b) => a.localeCompare(b, "en", { numeric: true })).at(-1);
  if (!last) throw new Error(`${dir} is empty`);
  return last;
};

function androidEnv(): { ANDROID_HOME: string; NDK_HOME: string } {
  const ANDROID_HOME = process.env.ANDROID_HOME || join(homedir(), "Library/Android/sdk");
  return { ANDROID_HOME, NDK_HOME: process.env.NDK_HOME || join(ANDROID_HOME, "ndk", newest(join(ANDROID_HOME, "ndk"))) };
}

const run = (command: string, ...args: string[]) =>
  execFileSync(command, args, { cwd: app, stdio: "inherit", env: { ...process.env, ...androidEnv() } });
const tauri = (...args: string[]) => run(join(app, "node_modules/.bin/tauri"), ...args);

function asksForInternet(apk: string): boolean {
  const home = androidEnv().ANDROID_HOME;
  const aapt2 = join(home, "build-tools", newest(join(home, "build-tools")), "aapt2");
  return execFileSync(aapt2, ["dump", "permissions", apk], { encoding: "utf8" }).includes("android.permission.INTERNET");
}

function build(release: boolean): void {
  const { args, apk } = apkPlan(release);
  if (!existsSync(join(app, "node_modules/.bin/tauri"))) run("npm", "ci");
  run("npm", "run", "build");
  if (!existsSync(join(app, "src-tauri/gen/android"))) tauri("android", "init", "--ci");
  // The WebView fetches the public reader API (https://mangaka.itonami.cloud), so INTERNET is required. gen/ is not
  // committed, so the permission is put back after a fresh init: without it the APK builds but cannot load works.
  const xml = readFileSync(manifest, "utf8");
  if (!/uses-permission[^>]*INTERNET/.test(xml)) {
    writeFileSync(manifest, xml.replace(/<application/, '<uses-permission android:name="android.permission.INTERNET" />\n    <application'));
  }
  // AGP packages incrementally into the old APK and keeps the space of replaced entries; start from none.
  for (const old of [outputs, "src-tauri/gen/android/app/build/intermediates/apk"]) rmSync(join(app, old), { recursive: true, force: true });
  tauri(...args);
  if (!asksForInternet(apk)) throw new Error("the APK does not ask for android.permission.INTERNET");
  console.log(`${createHash("sha256").update(readFileSync(apk)).digest("hex")}  ${apk}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) build(process.argv.includes("--release"));
