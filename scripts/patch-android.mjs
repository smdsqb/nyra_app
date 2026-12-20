/**
 * Patches the expo-prebuilt android project so `assembleRelease` produces an
 * INSTALLABLE APK (signed with the auto-generated debug keystore) without any
 * Play Store signing setup. Safe to run repeatedly.
 */
import fs from "node:fs";

const gradlePath = "android/app/build.gradle";
if (!fs.existsSync(gradlePath)) {
  console.error(`patch-android: ${gradlePath} not found — run "npx expo prebuild -p android" first.`);
  process.exit(1);
}

let s = fs.readFileSync(gradlePath, "utf8");

const releaseBlock = s.match(/release\s*\{[\s\S]*?\n(\s*)\}/);
if (releaseBlock && !releaseBlock[0].includes("signingConfig")) {
  s = s.replace(/(release\s*\{)/, "$1\n            signingConfig signingConfigs.debug");
  fs.writeFileSync(gradlePath, s);
  console.log("patch-android: release build now signed with the debug keystore (installable demo APK).");
} else {
  console.log("patch-android: release signing already configured, no changes.");
}

// Friendly APK label
const stringsPath = "android/app/src/main/res/values/strings.xml";
if (fs.existsSync(stringsPath)) {
  let st = fs.readFileSync(stringsPath, "utf8");
  st = st.replace(/<string name="app_name">.*?<\/string>/, '<string name="app_name">Nyra</string>');
  fs.writeFileSync(stringsPath, st);
  console.log("patch-android: app label set to Nyra.");
}
