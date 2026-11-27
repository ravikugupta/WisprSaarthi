import React from "react";
import { ShieldCheck, Volume2, Type, Sparkles, RotateCcw } from "lucide-react";
import type { SupportedLanguage, UserPreferences } from "../types";

interface PreferencesViewProps {
  preferences: UserPreferences;
  onUpdatePreferences: (patch: Partial<UserPreferences>) => Promise<void>;
  onResetAllDemo: () => Promise<void>;
  onBackToVoice: () => void;
}

const LANGUAGES: { value: SupportedLanguage; nativeLabel: string }[] = [
  { value: "Mixed (Auto)", nativeLabel: "Natural Mix (Hinglish / Tanglish / Auto)" },
  { value: "English", nativeLabel: "English (Indian)" },
  { value: "Hindi", nativeLabel: "हिन्दी (Hindi)" },
  { value: "Kannada", nativeLabel: "ಕನ್ನಡ (Kannada)" },
  { value: "Tamil", nativeLabel: "தமிழ் (Tamil)" },
  { value: "Telugu", nativeLabel: "తెలుగు (Telugu)" },
  { value: "Marathi", nativeLabel: "मराठी (Marathi)" },
  { value: "Bengali", nativeLabel: "বাংলা (Bengali)" },
  { value: "Malayalam", nativeLabel: "മലയാളം (Malayalam)" },
];

export const PreferencesView: React.FC<PreferencesViewProps> = ({
  preferences,
  onUpdatePreferences,
  onResetAllDemo,
  onBackToVoice,
}) => {
  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-8">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between border-b border-stone-200 pb-6">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#18202F]">
            Language, Voice & Trust Preferences
          </h1>
          <p className="mt-2 text-lg text-[#475569]">
            Adjust how WisprSaarthi listens, speaks, and shares updates with{" "}
            {preferences.caregiverName}.
          </p>
        </div>
        <button
          type="button"
          onClick={onBackToVoice}
          className="min-h-[48px] rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-base font-semibold text-[#18202F] hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Back to Voice Companion
        </button>
      </div>

      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        {/* Language & Speech Section */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
          <div className="flex items-center gap-3 mb-5">
            <Volume2 className="h-6 w-6 text-[#0F5C59]" />
            <h2 className="font-display text-xl font-bold text-[#18202F]">
              Language & Voice Comfort
            </h2>
          </div>

          <div className="space-y-6">
            <div>
              <label
                htmlFor="preferred-language"
                className="block text-base font-semibold text-[#18202F] mb-2"
              >
                Preferred Spoken Language
              </label>
              <p className="text-sm text-[#475569] mb-3">
                You never have to stay in one language — WisprSaarthi understands
                natural code-switching automatically.
              </p>
              <select
                id="preferred-language"
                value={preferences.preferredLanguage}
                onChange={(e) =>
                  onUpdatePreferences({
                    preferredLanguage: e.target.value as SupportedLanguage,
                  })
                }
                className="w-full min-h-[52px] rounded-xl border border-stone-300 bg-[#FAF9F6] px-4 text-base font-medium text-[#18202F]"
              >
                {LANGUAGES.map((lang) => (
                  <option key={lang.value} value={lang.value}>
                    {lang.nativeLabel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <span className="block text-base font-semibold text-[#18202F] mb-2">
                Companion Speaking Speed
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onUpdatePreferences({ speechSpeed: "normal" })}
                  className={`min-h-[52px] rounded-xl border px-4 text-base font-semibold transition-colors cursor-pointer ${
                    preferences.speechSpeed === "normal"
                      ? "border-[#0F5C59] bg-[#0F5C59] text-white"
                      : "border-stone-300 bg-white text-[#18202F] hover:bg-stone-50"
                  }`}
                >
                  Normal Pace
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePreferences({ speechSpeed: "slow" })}
                  className={`min-h-[52px] rounded-xl border px-4 text-base font-semibold transition-colors cursor-pointer ${
                    preferences.speechSpeed === "slow"
                      ? "border-[#0F5C59] bg-[#0F5C59] text-white"
                      : "border-stone-300 bg-white text-[#18202F] hover:bg-stone-50"
                  }`}
                >
                  Slow & Clear
                </button>
              </div>
            </div>

            <div className="flex items-start justify-between gap-4 border-t border-stone-100 pt-5">
              <div>
                <p className="text-base font-semibold text-[#18202F]">
                  Home Noise Shield (Fan, TV & Traffic)
                </p>
                <p className="mt-1 text-sm text-[#475569]">
                  Applies high-pass audio filtering before transcription so ceiling
                  fans or television sounds do not interfere.
                </p>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={preferences.noiseShieldEnabled}
                onClick={() =>
                  onUpdatePreferences({
                    noiseShieldEnabled: !preferences.noiseShieldEnabled,
                  })
                }
                className={`min-h-[44px] min-w-[78px] rounded-xl px-4 text-sm font-semibold transition-colors cursor-pointer shrink-0 ${
                  preferences.noiseShieldEnabled
                    ? "bg-[#0F5C59] text-white"
                    : "bg-stone-200 text-[#18202F]"
                }`}
              >
                {preferences.noiseShieldEnabled ? "On" : "Off"}
              </button>
            </div>
          </div>
        </section>

        {/* Accessibility & Family Privacy Section */}
        <section className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 flex flex-col justify-between">
          <div className="space-y-6">
            <div className="flex items-center gap-3">
              <Type className="h-6 w-6 text-[#0F5C59]" />
              <h2 className="font-display text-xl font-bold text-[#18202F]">
                Reading Size & Family Trust Controls
              </h2>
            </div>

            <div>
              <span className="block text-base font-semibold text-[#18202F] mb-2">
                Screen Text Size
              </span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => onUpdatePreferences({ textSize: "large" })}
                  className={`min-h-[52px] rounded-xl border px-4 text-base font-semibold transition-colors cursor-pointer ${
                    preferences.textSize === "large"
                      ? "border-[#0F5C59] bg-[#0F5C59] text-white"
                      : "border-stone-300 bg-white text-[#18202F] hover:bg-stone-50"
                  }`}
                >
                  Large (Default)
                </button>
                <button
                  type="button"
                  onClick={() => onUpdatePreferences({ textSize: "xlarge" })}
                  className={`min-h-[52px] rounded-xl border px-4 text-base font-semibold transition-colors cursor-pointer ${
                    preferences.textSize === "xlarge"
                      ? "border-[#0F5C59] bg-[#0F5C59] text-white"
                      : "border-stone-300 bg-white text-[#18202F] hover:bg-stone-50"
                  }`}
                >
                  Extra Large
                </button>
              </div>
            </div>

            <div className="space-y-4 border-t border-stone-100 pt-5">
              <div className="flex items-center gap-2 text-base font-semibold text-[#18202F]">
                <ShieldCheck className="h-5 w-5 text-[#0F5C59]" />
                <span>Your Privacy & Control</span>
              </div>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-base text-[#334155]">
                  Always ask {preferences.elderName} before notifying{" "}
                  {preferences.caregiverName}
                </span>
                <input
                  type="checkbox"
                  checked={preferences.requireConsentBeforeAlert}
                  onChange={(e) =>
                    onUpdatePreferences({
                      requireConsentBeforeAlert: e.target.checked,
                    })
                  }
                  className="h-6 w-6 accent-[#0F5C59] cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-base text-[#334155]">
                  Share daily wellbeing summaries with {preferences.caregiverName}
                </span>
                <input
                  type="checkbox"
                  checked={preferences.shareWellbeingWithFamily}
                  onChange={(e) =>
                    onUpdatePreferences({
                      shareWellbeingWithFamily: e.target.checked,
                    })
                  }
                  className="h-6 w-6 accent-[#0F5C59] cursor-pointer"
                />
              </label>

              <label className="flex items-center justify-between gap-4 cursor-pointer">
                <span className="text-base text-[#334155]">
                  Save life stories in the Family Memory Archive
                </span>
                <input
                  type="checkbox"
                  checked={preferences.shareMemoriesWithFamily}
                  onChange={(e) =>
                    onUpdatePreferences({
                      shareMemoriesWithFamily: e.target.checked,
                    })
                  }
                  className="h-6 w-6 accent-[#0F5C59] cursor-pointer"
                />
              </label>
            </div>
          </div>

          <div className="mt-8 border-t border-stone-100 pt-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2 text-sm text-[#475569]">
              <Sparkles className="h-4 w-4 text-[#0F5C59]" />
              <span>WisprSaarthi supports family care — not medical diagnosis.</span>
            </div>
            <button
              type="button"
              onClick={onResetAllDemo}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-stone-300 px-4 py-2 text-sm font-semibold text-[#475569] hover:bg-stone-50 hover:text-[#18202F] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              Restore Sample Data
            </button>
          </div>
        </section>
      </div>
    </div>
  );
};
