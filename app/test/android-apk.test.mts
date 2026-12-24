import { test } from "node:test";
import assert from "node:assert/strict";
import { apkPlan } from "../scripts/android-apk.mts";

test("debug and release APKs hold code for arm64 devices and x86_64 PCs", () => {
  for (const release of [false, true]) {
    const { args, apk } = apkPlan(release);
    assert.match(args.join(" "), /--apk --target aarch64 --target x86_64 --ci$/);
    assert.equal(args.includes("--debug"), !release);
    assert.ok(apk.endsWith(release ? "/release/app-universal-release-unsigned.apk" : "/debug/app-universal-debug.apk"));
  }
});
