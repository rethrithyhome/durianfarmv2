import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "./index.css";
import App from "./App.tsx";
import { AppErrorBoundary } from "@/components/AppErrorBoundary";
import { AuthProvider } from "@/contexts/AuthContext";
import { DarkModeProvider } from "@/contexts/DarkModeContext";
import { ConfirmProvider } from "@/components/ui/ConfirmDialog";
import { ToastProvider } from "@/components/ui/Toast";
import { applyThemeVars, DEFAULT_THEME } from "@/lib/theme";
import { applyTextSize, getTextSize } from "@/lib/textSize";
import "@/lib/install"; // catch the install prompt before React mounts

// Apply a default theme's CSS variables immediately, before the first
// paint, so every screen (including the loading spinner and login page,
// which render before the farm's saved theme is known) has valid colors.
// Dark mode here mirrors DarkModeContext's own localStorage/system-
// preference check, so there's no flash of the wrong mode on load.
const storedDark = localStorage.getItem("durian-dark-mode");
const initialDark = storedDark !== null ? storedDark === "1" : (window.matchMedia?.("(prefers-color-scheme: dark)").matches ?? false);
applyThemeVars(DEFAULT_THEME, initialDark);
applyTextSize(getTextSize());

const queryClient = new QueryClient({
  defaultOptions: {
    // offlineFirst: with no signal, still try — the service worker answers
    // from its copy of the last data instead of the page waiting forever.
    queries: { retry: 1, staleTime: 30_000, networkMode: "offlineFirst" },
    // Writes handle being offline themselves (useOfflineMutation queues
    // them in IndexedDB), so never let React Query pause them while the
    // phone has no signal — that left the save button spinning forever.
    mutations: { networkMode: "always" },
  },
});

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <DarkModeProvider>
          <ToastProvider>
            <ConfirmProvider>
              <AppErrorBoundary>
                <App />
              </AppErrorBoundary>
            </ConfirmProvider>
          </ToastProvider>
        </DarkModeProvider>
      </AuthProvider>
    </QueryClientProvider>
  </StrictMode>
);
