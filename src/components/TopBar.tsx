import React from "react";

export type AppView = "companion" | "memories" | "family" | "preferences";

interface TopBarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onStartNewCheckIn: () => void;
  pendingAlertCount: number;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeView,
  onNavigate,
  onStartNewCheckIn,
  pendingAlertCount,
}) => {
  const navItems: { id: AppView; label: string }[] = [
    { id: "companion", label: "Talk to Saarthi" },
    { id: "memories", label: "Family Archive" },
    {
      id: "family",
      label:
        pendingAlertCount > 0
          ? `Wellbeing (${pendingAlertCount})`
          : "Wellbeing",
    },
    { id: "preferences", label: "Preferences" },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-[#FAF9F6]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => onNavigate("companion")}
          className="font-display text-2xl font-bold tracking-tight text-[#18202F] whitespace-nowrap shrink-0 cursor-pointer"
        >
          WisprSaarthi
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-base font-medium"
        >
          {navItems.map((item) => {
            const isActive = activeView === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`relative py-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                  isActive
                    ? "text-[#0F5C59] font-semibold underline underline-offset-8 decoration-2"
                    : "text-[#475569] hover:text-[#18202F] hover:underline underline-offset-8 decoration-stone-300"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Single primary action */}
        <div className="shrink-0">
          <button
            type="button"
            onClick={onStartNewCheckIn}
            className="min-h-[44px] rounded-xl bg-[#0F5C59] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0B4744] whitespace-nowrap shrink-0 cursor-pointer"
          >
            New Check-In
          </button>
        </div>
      </div>
    </header>
  );
};
