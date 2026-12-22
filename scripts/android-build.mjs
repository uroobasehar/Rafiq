/**
 * Builds a release APK or AAB on Windows, macOS or Linux:
 *   node scripts/android-build.mjs assembleRelease   → android/app/build/outputs/apk/release/app-release.apk
 *   node scripts/android-build.mjs bundleRelease     → android/app/build/outputs/bundle/release/app-release.aab
 * It regenerates the native android/ folder from app.config.ts first, then runs Gradle.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const task = process.argv[2] ?? 'assembleRelease';
const win = process.platform === 'win32';

function run(cmd, args, cwd = process.cwd()) {
  console.log(`\n> ${cmd} ${args.join(' ')}`);
  const r = spawnSync(cmd, args, { cwd, stdio: 'inherit', shell: win });
  if (r.status !== 0) {
    console.error(`\n✖ "${cmd} ${args.join(' ')}" failed (exit code ${r.status ?? r.signal}). See docs/GETTING_STARTED.md → Troubleshooting.`);
    process.exit(r.status ?? 1);
  }
}

run('npx', ['expo', 'prebuild', '--platform', 'android', '--clean', '--no-install']);
run(win ? 'gradlew.bat' : './gradlew', [task], path.resolve('android'));

const out =
  task === 'bundleRelease' ? 'android/app/build/outputs/bundle/release/app-release.aab' : 'android/app/build/outputs/apk/release/app-release.apk';
if (existsSync(out)) console.log(`\n✔ Done: ${path.resolve(out)}`);
