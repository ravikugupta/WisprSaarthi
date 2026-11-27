import { useEffect, useState } from "react";
import { Mic, BookHeart, HeartPulse, SlidersHorizontal } from "lucide-react";
import type { AppState, ConversationMode, UserPreferences } from "./types";
import { TopBar, type AppView } from "./components/TopBar";
import { VoiceCompanion } from "./components/VoiceCompanion";
import { MemoryLibrary } from "./components/MemoryLibrary";
import { FamilyDashboard } from "./components/FamilyDashboard";
import { PreferencesView } from "./components/PreferencesView";
import { speakWithSaarthi } from "./utils/audio";

export default function App() {
  const [appState, setAppState] = useState<AppState | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<AppView>("companion");
  const [mode, setMode] = useState<ConversationMode>("checkin");

  useEffect(() => {
    fetch("/api/state")
      .then(async (res) => {
        if (!res.ok) throw new Error("Failed to load WisprSaarthi state.");
        return (await res.json()) as AppState;
      })
      .then((data) => {
        setAppState(data);
        setLoading(false);
      })
      .catch((err) => {
        setLoadError(
          err instanceof Error ? err.message : "Could not connect to server."
        );
        setLoading(false);
      });
  }, []);

  const handleStartNewCheckIn = async (targetMode: ConversationMode = "checkin") => {
    if (!appState) return;
    setActiveView("companion");
    setMode(targetMode);
    try {
      const res = await fetch("/api/session/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: targetMode }),
      });
      const data = await res.json();
      if (res.ok && data.state) {
        setAppState(data.state);
        const greeting =
          data.state.conversation[data.state.conversation.length - 1];
        if (greeting?.text) {
          speakWithSaarthi({
            text: greeting.text,
            slowMode: data.state.preferences.speechSpeed === "slow",
          });
        }
      }
    } catch {
      // Keep current state if offline
    }
  };

  const handleUpdatePreferences = async (patch: Partial<UserPreferences>) => {
    if (!appState) return;
    try {
      const res = await fetch("/api/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json();
      if (res.ok && data.state) {
        setAppState(data.state);
      }
    } catch {
      // ignore transient errors
    }
  };

  const handleAlertAction = async (
    alertId: string,
    status: "verified" | "resolved"
  ) => {
    const res = await fetch(`/api/alerts/${alertId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (res.ok && data.state) {
      setAppState(data.state);
    }
  };

  const handleResetAllDemo = async () => {
    const res = await fetch("/api/demo/reset-all", { method: "POST" });
    const data = await res.json();
    if (res.ok && data.state) {
      setAppState(data.state);
      setActiveView("companion");
      setMode("checkin");
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center px-6">
        <div className="text-center">
          <p className="font-display text-2xl font-bold text-[#18202F]">
            WisprSaarthi
          </p>
          <p className="mt-2 text-base text-[#475569]">
            Preparing your voice companion...
          </p>
        </div>
      </div>
    );
  }

  if (loadError || !appState) {
    return (
      <div className="min-h-screen bg-[#FAF9F6] flex items-center justify-center px-6">
        <div className="max-w-md rounded-2xl border border-stone-200 bg-white p-8 text-center">
          <h1 className="font-display text-2xl font-bold text-[#18202F]">
            WisprSaarthi
          </h1>
          <p className="mt-3 text-base text-[#475569]">
            {loadError || "Unable to load companion session."}
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-6 min-h-[48px] rounded-xl bg-[#0F5C59] px-6 py-3 text-base font-semibold text-white cursor-pointer"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }

  const pendingAlertCount = appState.alerts.filter(
    (a) => a.status === "pending_verification"
  ).length;

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-[#18202F] pb-20 md:pb-8">
      <TopBar
        activeView={activeView}
        onNavigate={setActiveView}
        onStartNewCheckIn={() => handleStartNewCheckIn("checkin")}
        pendingAlertCount={pendingAlertCount}
      />

      <main>
        {activeView === "companion" && (
          <VoiceCompanion
            state={appState}
            mode={mode}
            onModeChange={(nextMode) => setMode(nextMode)}
            onNavigate={setActiveView}
            onStateUpdate={setAppState}
            onUpdatePreferences={handleUpdatePreferences}
          />
        )}

        {activeView === "memories" && (
          <MemoryLibrary
            memories={appState.memories}
            elderName={appState.preferences.elderName}
            slowMode={appState.preferences.speechSpeed === "slow"}
            onRecordNewMemory={() => handleStartNewCheckIn("memory")}
          />
        )}

        {activeView === "family" && (
          <FamilyDashboard
            state={appState}
            onAlertAction={handleAlertAction}
            onOpenMemories={() => setActiveView("memories")}
          />
        )}

        {activeView === "preferences" && (
          <PreferencesView
            preferences={appState.preferences}
            onUpdatePreferences={handleUpdatePreferences}
            onResetAllDemo={handleResetAllDemo}
            onBackToVoice={() => setActiveView("companion")}
          />
        )}
      </main>

      {/* Mobile Compact Bottom Tab Bar (<= 15% mobile viewport height) */}
      <nav
        aria-label="Mobile Navigation"
        className="fixed bottom-0 left-0 right-0 z-40 grid h-16 grid-cols-4 border-t border-stone-200 bg-white/95 backdrop-blur-md md:hidden"
      >
        {(
          [
            { id: "companion", label: "Saarthi", icon: Mic },
            { id: "memories", label: "Stories", icon: BookHeart },
            { id: "family", label: "Wellbeing", icon: HeartPulse },
            { id: "preferences", label: "Settings", icon: SlidersHorizontal },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveView(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 text-xs font-semibold cursor-pointer ${
                active ? "text-[#0F5C59]" : "text-[#475569]"
              }`}
            >
              <Icon className="h-5 w-5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
