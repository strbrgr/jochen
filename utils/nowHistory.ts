import { execFileSync } from "child_process";
import path from "path";
import { ImageType } from "@/app/components/image-with-caption";

// The /now page's history is read straight from git at build time, for the
// last 12 months. One snapshot per calendar month (the last commit in that
// month); the month of the latest commit is left out because it matches the
// live page.

const NOW_PAGE = "app/now/page.mdx";
const NOW_DIR = path.posix.dirname(NOW_PAGE);

export type NowSnapshot = {
  month: string; // YYYY-MM, used as the route segment
  sha: string;
  date: string; // ISO author date of the snapshot commit
  edits: number; // commits to the page in that month
};

const IMAGE_MIME: Record<string, string> = {
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
};

// Components that old versions import and that the snapshot renderer supplies
// itself, so their import lines can be dropped.
const PROVIDED_COMPONENTS = new Set(["BuildDate", "ImageWithCaption"]);

function git(args: string[]): Buffer {
  return execFileSync("git", args, {
    cwd: process.cwd(),
    maxBuffer: 64 * 1024 * 1024,
    stdio: ["ignore", "pipe", "ignore"],
  });
}

type History = {
  snapshots: NowSnapshot[]; // newest first
  latestMonth?: string; // month of the latest commit, i.e. the live page
};

let cached: History | undefined;

function getHistory(): History {
  if (cached) return cached;

  let log: string;
  try {
    log = git(["log", "--format=%H%x09%aI", "--", NOW_PAGE]).toString();
  } catch {
    // Not a git checkout, or git is missing: no history to show.
    return (cached = { snapshots: [] });
  }

  // git log is newest first, so the first commit seen per month is its last.
  const byMonth = new Map<string, NowSnapshot>();
  for (const line of log.trim().split("\n")) {
    const [sha, date] = line.split("\t");
    if (!sha || !date) continue;
    const month = date.slice(0, 7);
    const seen = byMonth.get(month);
    if (seen) seen.edits++;
    else byMonth.set(month, { month, sha, date, edits: 1 });
  }

  const [latest, ...past] = byMonth.values();
  const since = latest ? nowWindow(latest.month)[0] : "";
  cached = {
    snapshots: past.filter((s) => s.month >= since && prepareSource(s.sha) !== null),
    latestMonth: latest?.month,
  };
  return cached;
}

export function getNowSnapshots(): NowSnapshot[] {
  return getHistory().snapshots;
}

export function getNowLatestMonth(): string | undefined {
  return getHistory().latestMonth;
}

// How far back the history goes, counting the live month.
const WINDOW_MONTHS = 12;

/** The WINDOW_MONTHS months ending at `latest` (YYYY-MM), oldest first. */
export function nowWindow(latest: string): string[] {
  const [y, m] = latest.split("-").map(Number);
  return Array.from({ length: WINDOW_MONTHS }, (_, i) => {
    const d = new Date(Date.UTC(y, m - WINDOW_MONTHS + i, 1));
    return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
  });
}

export function getNowSnapshot(month: string): NowSnapshot | undefined {
  return getNowSnapshots().find((s) => s.month === month);
}

export function formatMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-US", {
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

/**
 * The page source at `sha`, rewritten so @mdx-js/mdx can evaluate it without
 * a bundler: image imports become data URLs read from the same commit,
 * component imports are dropped (the renderer passes them in), and
 * `ImageType` is inlined. Returns null if the version imports anything else,
 * so it is skipped rather than failing the build.
 */
const prepared = new Map<string, string | null>();

export function prepareSource(sha: string): string | null {
  if (!prepared.has(sha)) prepared.set(sha, rewriteSource(sha));
  return prepared.get(sha)!;
}

function rewriteSource(sha: string): string | null {
  let source: string;
  try {
    source = git(["show", `${sha}:${NOW_PAGE}`]).toString();
  } catch {
    return null;
  }

  const prelude: string[] = [];
  let ok = true;

  const body = source.replace(
    /^import\s+(.+?)\s+from\s+["'](.+?)["'];?\s*$/gm,
    (_line, clause: string, spec: string) => {
      const ext = path.posix.extname(spec).toLowerCase();

      if (IMAGE_MIME[ext] && spec.startsWith("./") && /^\w+$/.test(clause)) {
        try {
          const file = path.posix.join(NOW_DIR, spec);
          const data = git(["show", `${sha}:${file}`]).toString("base64");
          prelude.push(`export const ${clause} = "data:${IMAGE_MIME[ext]};base64,${data}";`);
        } catch {
          ok = false;
        }
        return "";
      }

      const named = clause.match(/^\{(.+)\}$/);
      if (named && spec.startsWith("../components/")) {
        for (const name of named[1].split(",").map((n) => n.trim())) {
          if (name === "ImageType") {
            prelude.push(`export const ImageType = ${JSON.stringify(ImageType)};`);
          } else if (!PROVIDED_COMPONENTS.has(name)) {
            ok = false;
          }
        }
        return "";
      }

      ok = false;
      return "";
    },
  );

  return ok ? `${prelude.join("\n")}\n\n${body}` : null;
}
