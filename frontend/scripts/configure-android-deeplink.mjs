import { readFileSync, writeFileSync } from "node:fs";

const manifestPath = "android/app/src/main/AndroidManifest.xml";
let manifest = readFileSync(manifestPath, "utf8");

if (manifest.includes('android:scheme="com.civicmind.app"')) {
  console.log("CivicMind deep-link intent filter already exists.");
  process.exit(0);
}

const activityPattern = /(<activity\\b(?=[^>]*android:name="[^"]*MainActivity")[\\s\\S]*?>)([\\s\\S]*?)(<\\/activity>)/;
const match = manifest.match(activityPattern);

if (!match) {
  throw new Error("MainActivity declaration not found in AndroidManifest.xml");
}

const intentFilter = `
            <intent-filter>
                <action android:name="android.intent.action.VIEW" />
                <category android:name="android.intent.category.DEFAULT" />
                <category android:name="android.intent.category.BROWSABLE" />
                <data android:scheme="com.civicmind.app" android:host="auth" android:path="/callback" />
            </intent-filter>`;

manifest = manifest.replace(activityPattern, `${match[1]}${match[2]}${intentFilter}\\n        ${match[3]}`);
writeFileSync(manifestPath, manifest);
console.log("CivicMind OAuth deep-link intent filter added.");
