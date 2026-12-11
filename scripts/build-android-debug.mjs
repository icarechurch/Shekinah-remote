import { spawnSync } from "node:child_process";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const androidDirectory = resolve(projectRoot, "android");
const isWindows = process.platform === "win32";
const command = isWindows ? "cmd.exe" : "./gradlew";
const args = isWindows ? ["/d", "/c", "gradlew.bat", "assembleDebug"] : ["assembleDebug"];
const result = spawnSync(command, args, { cwd: androidDirectory, stdio: "inherit" });

if (result.error) {
  console.error(`Could not start the Android Gradle wrapper: ${result.error.message}`);
  process.exit(1);
}

process.exitCode = result.status ?? 1;
