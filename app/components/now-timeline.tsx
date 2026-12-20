import Link from "next/link";
import { cn } from "@/utils/cn";
import { formatMonth, getNowLatestMonth, getNowSnapshots, nowWindow } from "@/utils/nowHistory";

type Props = {
  // The snapshot month being viewed; omitted on the live page.
  active?: string;
};

// Dot size grows with how often the page was edited that month.
function dotSize(edits: number) {
  if (edits >= 4) return "size-3";
  if (edits >= 2) return "size-2.5";
  return "size-2";
}

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg viewBox="0 0 20 20" className="size-5" fill="none" stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={direction === "left" ? "M12.5 4.5 7 10l5.5 5.5" : "M7.5 4.5 13 10l-5.5 5.5"} />
    </svg>
  );
}

const label =
  "pointer-events-none absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap text-xs transition-opacity duration-150";

// The selected month keeps its label, except while another dot is hovered or
// focused, so two labels never overlap.
const activeLabel =
  "text-[var(--foreground)] [ol:has(.now-dot:not(.is-active):hover)_&]:opacity-0 [ol:has(.now-dot:not(.is-active):focus-visible)_&]:opacity-0";

export function NowTimeline({ active }: Props) {
  const snapshots = getNowSnapshots(); // newest first
  const latest = getNowLatestMonth();
  if (snapshots.length === 0 || !latest) return null;

  const byMonth = new Map(snapshots.map((s) => [s.month, s]));
  const months = nowWindow(latest);

  const index = active ? snapshots.findIndex((s) => s.month === active) : -1;
  const older = snapshots[index + 1];
  const newer = active ? (index > 0 ? snapshots[index - 1].month : "now") : undefined;

  const step =
    "-mt-1 grid size-8 shrink-0 place-items-center rounded-full transition-colors hover:bg-neutral-100 hover:text-[var(--foreground)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-neutral-400 dark:hover:bg-neutral-800";

  return (
    <nav aria-label="Past versions of this page" className="mb-10 flex items-start gap-1 pt-5 text-sm text-gray-500">
      {older ? (
        <Link href={`/now/${older.month}`} className={step} rel="prev" aria-label={`Previous: ${formatMonth(older.month)}`}>
          <Chevron direction="left" />
        </Link>
      ) : (
        <span className="size-8 shrink-0" aria-hidden />
      )}

      <ol className="relative flex flex-1 before:absolute before:inset-x-0 before:top-3 before:h-px before:bg-neutral-300 dark:before:bg-neutral-700">
        {months.map((month, i) => {
          const snapshot = byMonth.get(month);
          const isLive = month === latest;
          const isActive = isLive ? !active : month === active;
          const showYear = i === 0 || month.endsWith("-01");

          let node;
          if (isLive) {
            node = (
              <Link
                href="/now"
                className={cn("now-dot group relative grid size-6 place-items-center", isActive && "is-active")}
                aria-current={isActive ? "page" : undefined}
                aria-label="Now"
              >
                <span className={cn(label, isActive ? activeLabel : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")}>
                  Now
                </span>
                {!isActive && <span className="absolute size-3 rounded-full bg-neutral-400 opacity-40 motion-safe:animate-ping" />}
                <span
                  className={cn(
                    "relative size-3 rounded-full border-2 border-[var(--foreground)] ring-[3px] ring-[var(--background)] transition-colors",
                    isActive ? "bg-[var(--foreground)]" : "bg-[var(--background)]",
                  )}
                />
              </Link>
            );
          } else if (snapshot) {
            node = (
              <Link
                href={`/now/${month}`}
                className={cn("now-dot group relative grid size-6 place-items-center", isActive && "is-active")}
                aria-current={isActive ? "page" : undefined}
                aria-label={`${formatMonth(month)}, ${snapshot.edits} edit${snapshot.edits === 1 ? "" : "s"}`}
              >
                <span className={cn(label, isActive ? activeLabel : "opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100")}>
                  {formatMonth(month)}
                </span>
                <span
                  className={cn(
                    "rounded-full ring-[3px] ring-[var(--background)] transition-all duration-150",
                    isActive
                      ? "size-3 bg-[var(--foreground)]"
                      : cn(dotSize(snapshot.edits), "bg-neutral-400 group-hover:scale-125 group-hover:bg-[var(--foreground)]"),
                  )}
                />
              </Link>
            );
          } else {
            // A month without edits keeps its slot, so spacing follows time.
            node = (
              <span className="grid size-6 place-items-center" aria-hidden>
                <span className="size-1 rounded-full bg-neutral-300 ring-[3px] ring-[var(--background)] dark:bg-neutral-700" />
              </span>
            );
          }

          return (
            <li key={month} className="flex flex-1 flex-col items-center">
              {node}
              <span className="mt-1 h-4 text-[10px] tabular-nums text-gray-400" aria-hidden>
                {showYear ? month.slice(0, 4) : ""}
              </span>
            </li>
          );
        })}
      </ol>

      {newer ? (
        <Link
          href={newer === "now" ? "/now" : `/now/${newer}`}
          className={step}
          rel="next"
          aria-label={`Next: ${newer === "now" ? "Now" : formatMonth(newer)}`}
        >
          <Chevron direction="right" />
        </Link>
      ) : (
        <span className="size-8 shrink-0" aria-hidden />
      )}
    </nav>
  );
}
