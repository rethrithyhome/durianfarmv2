import { Component, type ErrorInfo, type ReactNode } from "react";
import { RefreshCw } from "lucide-react";
import { C } from "@/lib/tokens";

/*
 * Without this, any error while drawing a page left a blank white screen.
 * The usual cause is a page's code file that can't be loaded: after a new
 * version is published the old files are gone, or the signal dropped while
 * it was downloading. Those fix themselves with a reload, so that is done
 * once automatically; anything else shows a message with a reload button.
 */

const RELOAD_KEY = "chunk-reload-at";

function isChunkLoadError(err: unknown): boolean {
  const msg = String((err as { message?: string })?.message ?? err);
  return /dynamically imported module|Importing a module script failed|error loading dynamically imported|Loading chunk|preload CSS|module script/i.test(msg);
}

/** Reloads the page, at most once a minute (so a real outage can't loop). */
function reloadOnceForNewVersion(): boolean {
  try {
    const last = Number(sessionStorage.getItem(RELOAD_KEY) || 0);
    if (Date.now() - last < 60_000) return false;
    sessionStorage.setItem(RELOAD_KEY, String(Date.now()));
  } catch { /* private mode: still reload */ }
  window.location.reload();
  return true;
}

if (typeof window !== "undefined") {
  // Vite fires this when a lazy page's files fail to load.
  window.addEventListener("vite:preloadError", (e) => {
    if (navigator.onLine && reloadOnceForNewVersion()) e.preventDefault();
  });
}

interface State { error: unknown; key?: string }

export class AppErrorBoundary extends Component<{ children: ReactNode; resetKey?: string }, State> {
  state: State = { error: null, key: this.props.resetKey };

  static getDerivedStateFromError(error: unknown): Partial<State> {
    return { error };
  }

  // Moving to another page clears the error.
  static getDerivedStateFromProps(props: { resetKey?: string }, state: State): Partial<State> | null {
    return props.resetKey !== state.key ? { error: null, key: props.resetKey } : null;
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error("page crashed", error, info.componentStack);
    if (isChunkLoadError(error) && navigator.onLine) reloadOnceForNewVersion();
  }

  render() {
    if (!this.state.error) return this.props.children;
    const offline = typeof navigator !== "undefined" && !navigator.onLine;
    const chunk = isChunkLoadError(this.state.error);
    return (
      <div className="flex flex-col items-center justify-center text-center gap-3 py-16 px-6">
        <div className="text-base font-bold" style={{ color: C.green }}>
          {offline ? "គ្មានអ៊ីនធឺណិត" : chunk ? "មានកំណែថ្មីរបស់ App" : "ទំព័រនេះមានបញ្ហា"}
        </div>
        <div className="text-xs leading-relaxed max-w-xs" style={{ color: C.inkSoft }}>
          {offline
            ? "ទំព័រនេះមិនទាន់បានទាញយកមកទូរស័ព្ទនៅឡើយ។ សូមភ្ជាប់អ៊ីនធឺណិត ហើយចុចផ្ទុកឡើងវិញ។"
            : chunk
              ? "សូមចុចផ្ទុកឡើងវិញ ដើម្បីប្រើកំណែថ្មី។ ទិន្នន័យដែលបានរក្សាទុក មិនបាត់ទេ។"
              : "សូមចុចផ្ទុកឡើងវិញ។ បើនៅតែកើត សូមប្រាប់អ្នកគ្រប់គ្រងប្រព័ន្ធ។"}
        </div>
        <button onClick={() => window.location.reload()} className="mt-1 flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-bold" style={{ background: "var(--grad-primary)", color: "#fff" }}>
          <RefreshCw size={15} /> ផ្ទុកឡើងវិញ
        </button>
      </div>
    );
  }
}
