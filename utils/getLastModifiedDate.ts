import { execFileSync } from "child_process";

/**
 * When `fileRelativePath` (relative to the repo root) was last committed, as
 * an ISO string. Falls back to the build time when git or its history is
 * unavailable.
 *
 * Git is used rather than the file's mtime: on a fresh checkout, such as a
 * deploy build, mtime is the clone time. It also keeps the bundler from
 * tracing the whole project, which a runtime-built fs path forces.
 */
export function getFileLastModifiedDate(fileRelativePath: string) {
  try {
    const date = execFileSync("git", ["log", "-1", "--format=%aI", "--", fileRelativePath], {
      cwd: process.cwd(),
      stdio: ["ignore", "pipe", "ignore"],
    })
      .toString()
      .trim();
    if (date) return date;
  } catch {
    // Not a git checkout, or git is missing.
  }
  return new Date().toISOString();
}
