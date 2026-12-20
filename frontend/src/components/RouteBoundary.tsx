import { Component, Suspense, type ReactNode } from "react";
import { tr } from "@/i18n";
import { ErrorState } from "./ui/StateViews";

// Keep Vite's rejection intact so React.lazy passes it to this boundary.
// Ordinary render errors and API failures must never trigger a reload.
const preloadErrors = new WeakSet<Error>();
window.addEventListener("vite:preloadError", ({ payload }) => {
  if (payload instanceof Error) preloadErrors.add(payload);
});

const reloadKey = "route-chunk-reload";

export default class RouteBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false };

  static getDerivedStateFromError(error: Error) {
    if (!preloadErrors.has(error)) throw error;
    return { failed: true };
  }

  componentDidCatch() {
    // An open tab may still reference chunks removed by a deployment.
    // Retry once per tab and bundle, even if the server keeps returning 404.
    try {
      if (sessionStorage.getItem(reloadKey) === import.meta.url) return;
      sessionStorage.setItem(reloadKey, import.meta.url);
    } catch {
      // Without persistent loop protection, offer only the manual retry.
      return;
    }
    window.location.reload();
  }

  render() {
    if (this.state.failed) {
      return (
        <main className="mx-auto max-w-lg px-4 py-16" role="alert">
          <ErrorState
            title={tr("تعذر تحميل ملفات الصفحة")}
            onRetry={() => window.location.reload()}
          />
        </main>
      );
    }
    return (
      <Suspense
        fallback={
          <div className="min-h-[50vh] flex items-center justify-center text-slate-500">
            {tr("جاري التحميل...")}
          </div>
        }
      >
        {this.props.children}
      </Suspense>
    );
  }
}
