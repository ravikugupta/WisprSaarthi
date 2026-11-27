import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Mic,
  Square,
  Volume2,
  VolumeX,
  RotateCcw,
  Shield,
  Check,
  X,
  BookmarkPlus,
  BellRing,
  HeartPulse,
  Moon,
  Pill,
  Footprints,
  Users,
  Brain,
  AlertCircle,
} from "lucide-react";
import type {
  AppState,
  ChatTurn,
  ConversationMode,
} from "../types";
import {
  formatDuration,
  speakWithSaarthi,
  startNoiseFilteredRecording,
  stopSpeaking,
  type ActiveRecorder,
} from "../utils/audio";
import type { AppView } from "./TopBar";

interface VoiceCompanionProps {
  state: AppState;
  mode: ConversationMode;
  onModeChange: (mode: ConversationMode) => void;
  onNavigate: (view: AppView) => void;
  onStateUpdate: (nextState: AppState) => void;
  onUpdatePreferences: (patch: Partial<AppState["preferences"]>) => Promise<void>;
}

type VoiceStatus = "idle" | "listening" | "processing" | "speaking";

const QUICK_SPOKEN_SAMPLES: {
  label: string;
  text: string;
  modeHint?: ConversationMode;
}[] = [
  {
    label: "Slept well & walk",
    text: "Good morning. I slept well for 7 hours and went for a short walk outside.",
    modeHint: "checkin",
  },
  {
    label: "Hinglish medicine lapse",
    text: "Kal medicine li thi but today I forgot where I kept my blood pressure tablet.",
    modeHint: "checkin",
  },
  {
    label: "Tanglish feeling weak",
    text: "Medicine eduthuten but still feeling weak and a little dizzy today.",
    modeHint: "checkin",
  },
  {
    label: "Lonely & dizzy (Alert check)",
    text: "I feel dizzy again and I have not spoken to anyone this week. I feel lonely.",
    modeHint: "companion",
  },
  {
    label: "Share a childhood story",
    text: "My first job was teaching science in a small village school in 1975. I cycled nine kilometres every morning and bought a saree for my mother with my first salary.",
    modeHint: "memory",
  },
];

const MEMORY_QUESTIONS = [
  "What was your first job?",
  "What was your childhood village like?",
  "How did your family celebrate Diwali when you were young?",
  "What advice would you like to give your grandchildren?",
];

export const VoiceCompanion: React.FC<VoiceCompanionProps> = ({
  state,
  mode,
  onModeChange,
  onNavigate,
  onStateUpdate,
  onUpdatePreferences,
}) => {
  const { preferences, todayWellbeing, conversation } = state;

  const [voiceStatus, setVoiceStatus] = useState<VoiceStatus>("idle");
  const [volumeLevel, setVolumeLevel] = useState(0);
  const [liveCaption, setLiveCaption] = useState("");
  const [silenceNotice, setSilenceNotice] = useState<string | null>(null);
  const [silencePausePrompt, setSilencePausePrompt] = useState(false);
  const [restingLater, setRestingLater] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState(false);
  const [lastRecordedAudio, setLastRecordedAudio] = useState<{
    dataUrl: string;
    durationLabel: string;
  } | null>(null);
  const [memoryCandidateTurn, setMemoryCandidateTurn] = useState<string | null>(
    null
  );
  const [savingMemory, setSavingMemory] = useState(false);
  const [memorySavedNotice, setMemorySavedNotice] = useState<string | null>(
    null
  );
  const [showSamplePrompts, setShowSamplePrompts] = useState(false);

  const recorderRef = useRef<ActiveRecorder | null>(null);
  const transcriptEndRef = useRef<HTMLDivElement | null>(null);

  const lastSaarthiTurn = useMemo<ChatTurn | undefined>(() => {
    for (let i = conversation.length - 1; i >= 0; i--) {
      if (conversation[i].role === "saarthi") return conversation[i];
    }
    return undefined;
  }, [conversation]);

  const pendingConfirmationTurn = useMemo<ChatTurn | undefined>(() => {
    return [...conversation]
      .reverse()
      .find(
        (t) =>
          t.role === "saarthi" &&
          t.needsConfirmation &&
          t.confirmationStatus === "pending"
      );
  }, [conversation]);

  const pendingAlertTurn = useMemo<ChatTurn | undefined>(() => {
    return [...conversation]
      .reverse()
      .find(
        (t) =>
          t.role === "saarthi" &&
          t.suggestCaregiverAlert &&
          t.alertConsentStatus === "pending"
      );
  }, [conversation]);

  // Scroll conversation history smoothly when new messages arrive
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [conversation.length]);

  // Silence handling: 10s gentle encouragement, 30s continue later prompt
  useEffect(() => {
    if (voiceStatus !== "idle" || restingLater) {
      setSilenceNotice(null);
      setSilencePausePrompt(false);
      return;
    }

    const t10 = window.setTimeout(() => {
      setSilenceNotice("Take your time. I am listening.");
    }, 10000);

    const t30 = window.setTimeout(() => {
      setSilencePausePrompt(true);
      setSilenceNotice("Would you like to continue later?");
    }, 30000);

    return () => {
      window.clearTimeout(t10);
      window.clearTimeout(t30);
    };
  }, [voiceStatus, conversation.length, mode, restingLater]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      recorderRef.current?.cancel();
      stopSpeaking();
    };
  }, []);

  const isXLarge = preferences.textSize === "xlarge";

  const playSaarthiText = async (text: string) => {
    setVoiceStatus("speaking");
    await speakWithSaarthi({
      text,
      slowMode: preferences.speechSpeed === "slow",
      onStart: () => setVoiceStatus("speaking"),
      onEnd: () => setVoiceStatus("idle"),
    });
  };

  const handleReplayQuestion = () => {
    if (!lastSaarthiTurn) return;
    setRestingLater(false);
    playSaarthiText(lastSaarthiTurn.text);
  };

  const handleStopVoice = () => {
    stopSpeaking();
    setVoiceStatus("idle");
  };

  const handleConfirmDecision = async (
    turnId: string,
    decision: "confirmed" | "rejected" | "repeat"
  ) => {
    setErrorBanner(null);
    if (decision === "repeat") {
      handleReplayQuestion();
      return;
    }
    setVoiceStatus("processing");
    try {
      const res = await fetch("/api/wellbeing/confirm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turnId, decision }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Confirmation failed");
      onStateUpdate(data.state);
      const latest = data.state.conversation[data.state.conversation.length - 1];
      if (latest?.role === "saarthi") {
        await playSaarthiText(latest.text);
      } else {
        setVoiceStatus("idle");
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Could not save confirmation."
      );
      setVoiceStatus("idle");
    }
  };

  const handleAlertConsent = async (turnId: string, consent: boolean) => {
    setErrorBanner(null);
    setVoiceStatus("processing");
    try {
      const res = await fetch("/api/alerts/respond", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ turnId, consent }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Alert consent update failed");
      onStateUpdate(data.state);
      const latest = data.state.conversation[data.state.conversation.length - 1];
      if (latest?.role === "saarthi") {
        await playSaarthiText(latest.text);
      } else {
        setVoiceStatus("idle");
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Could not update alert status."
      );
      setVoiceStatus("idle");
    }
  };

  const processUserUtterance = async (
    spokenText: string,
    explicitMode?: ConversationMode
  ) => {
    const clean = spokenText.trim();
    if (!clean) return;

    setErrorBanner(null);
    setMemorySavedNotice(null);
    setRestingLater(false);

    const lower = clean.toLowerCase();

    // Voice-first navigation & confirmation shortcuts
    if (
      lower.includes("open family dashboard") ||
      lower.includes("show wellbeing") ||
      lower.includes("wellbeing summary")
    ) {
      onNavigate("family");
      return;
    }
    if (
      lower.includes("open family archive") ||
      lower.includes("show memories") ||
      lower.includes("memory library")
    ) {
      onNavigate("memories");
      return;
    }
    if (lower === "repeat" || lower === "repeat that" || lower === "dobara bolo") {
      handleReplayQuestion();
      return;
    }

    if (pendingConfirmationTurn) {
      if (
        lower === "yes" ||
        lower === "haan" ||
        lower === "ji haan" ||
        lower.includes("that is correct") ||
        lower === "correct"
      ) {
        await handleConfirmDecision(pendingConfirmationTurn.id, "confirmed");
        return;
      }
      if (lower === "no" || lower === "nahi" || lower === "no repeat") {
        await handleConfirmDecision(pendingConfirmationTurn.id, "rejected");
        return;
      }
    }

    if (pendingAlertTurn) {
      if (
        lower === "yes" ||
        lower === "haan" ||
        lower.includes("notify") ||
        lower.includes("tell meera")
      ) {
        await handleAlertConsent(pendingAlertTurn.id, true);
        return;
      }
      if (lower === "no" || lower === "nahi" || lower.includes("not now")) {
        await handleAlertConsent(pendingAlertTurn.id, false);
        return;
      }
    }

    const activeMode = explicitMode || mode;
    if (explicitMode && explicitMode !== mode) {
      onModeChange(explicitMode);
    }

    setVoiceStatus("processing");
    try {
      const res = await fetch("/api/converse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userText: clean,
          mode: activeMode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to reach WisprSaarthi voice service.");
      }

      onStateUpdate(data.state);

      if (data.isMemoryStoryCandidate || (activeMode === "memory" && clean.split(/\s+/).length >= 12)) {
        setMemoryCandidateTurn(clean);
      }

      if (data.saarthiTurn?.text) {
        await playSaarthiText(data.saarthiTurn.text);
      } else {
        setVoiceStatus("idle");
      }
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Something interrupted the conversation. Please try speaking again."
      );
      setVoiceStatus("idle");
    }
  };

  const handleToggleMic = async () => {
    setErrorBanner(null);
    setRestingLater(false);

    if (voiceStatus === "speaking") {
      stopSpeaking();
    }

    if (voiceStatus === "listening") {
      // Stop recording & transcribe via Gemini 3.5 Transcribe
      const recorder = recorderRef.current;
      recorderRef.current = null;
      if (!recorder) {
        setVoiceStatus("idle");
        return;
      }
      setVoiceStatus("processing");
      try {
        const audio = await recorder.stop();
        setLastRecordedAudio({
          dataUrl: audio.audioDataUrl,
          durationLabel: formatDuration(audio.durationSeconds),
        });

        const transRes = await fetch("/api/transcribe", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            audioBase64: audio.base64,
            mimeType: audio.mimeType,
          }),
        });
        const transData = await transRes.json();
        if (!transRes.ok) {
          throw new Error(transData.error || "Audio transcription failed.");
        }

        if (transData.isUnclear || !transData.transcript) {
          setLiveCaption("");
          const retryMsg =
            "I couldn't hear that clearly. Could you please repeat that slowly?";
          setErrorBanner(retryMsg);
          await playSaarthiText(retryMsg);
          return;
        }

        setLiveCaption(transData.transcript);
        await processUserUtterance(transData.transcript);
        setLiveCaption("");
      } catch (err) {
        setErrorBanner(
          err instanceof Error
            ? err.message
            : "Could not hear audio clearly. Please try again or use a sample phrase."
        );
        setVoiceStatus("idle");
      }
      return;
    }

    // Start recording
    try {
      setLiveCaption("");
      const rec = await startNoiseFilteredRecording({
        noiseShield: preferences.noiseShieldEnabled,
        onVolumeLevel: (lvl) => setVolumeLevel(lvl),
        onLiveTranscript: (interim) => setLiveCaption(interim),
      });
      recorderRef.current = rec;
      setVoiceStatus("listening");
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : "Microphone permission is needed to speak. You can also try the sample spoken phrases below."
      );
      setShowSamplePrompts(true);
      setVoiceStatus("idle");
    }
  };

  const handleSaveMemoryStory = async () => {
    if (!memoryCandidateTurn || savingMemory) return;
    setSavingMemory(true);
    setErrorBanner(null);
    try {
      const res = await fetch("/api/memories/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transcript: memoryCandidateTurn,
          promptQuestion: lastSaarthiTurn?.text || MEMORY_QUESTIONS[0],
          language: lastSaarthiTurn?.languageDetected || preferences.preferredLanguage,
          audioDataUrl: lastRecordedAudio?.dataUrl,
          durationLabel: lastRecordedAudio?.durationLabel || "1 min 15 sec",
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to archive story");
      onStateUpdate(data.state);
      setMemorySavedNotice(
        `Saved "${data.memory.title}" to the Family Memory Library.`
      );
      setMemoryCandidateTurn(null);
      await playSaarthiText(
        `That was a wonderful story, ${preferences.elderName}. I have saved it safely in your Family Memory Library for ${preferences.caregiverName} and your grandchildren.`
      );
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : "Could not save story right now."
      );
    } finally {
      setSavingMemory(false);
    }
  };

  const handlePickMemoryPrompt = async (question: string) => {
    onModeChange("memory");
    await playSaarthiText(`${preferences.elderName}, ${question}`);
  };

  // Waveform bar heights driven by real mic volume or subtle speaking animation
  const waveformBars = useMemo(() => {
    const factors = [0.45, 0.72, 1.0, 0.85, 0.55, 0.92, 0.65, 0.4, 0.78, 0.5];
    return factors.map((f, idx) => {
      if (voiceStatus === "listening") {
        const h = Math.max(14, Math.min(56, 14 + volumeLevel * 48 * f));
        return h;
      }
      if (voiceStatus === "speaking") {
        return 18 + ((idx % 3) + 1) * 8;
      }
      return 12;
    });
  }, [voiceStatus, volumeLevel]);

  const wellbeingRows = [
    {
      label: "Mood",
      value: todayWellbeing.mood,
      icon: HeartPulse,
    },
    {
      label: "Sleep",
      value:
        todayWellbeing.sleepHours !== "Pending"
          ? `${todayWellbeing.sleepQuality} · ${todayWellbeing.sleepHours}`
          : todayWellbeing.sleepQuality,
      icon: Moon,
    },
    {
      label: "Medicines",
      value: todayWellbeing.medicationTaken,
      icon: Pill,
    },
    {
      label: "Activity",
      value: todayWellbeing.physicalActivity,
      icon: Footprints,
    },
    {
      label: "Social",
      value: todayWellbeing.socialInteraction,
      icon: Users,
    },
    {
      label: "Memory",
      value: todayWellbeing.memoryConcerns || "None noted",
      icon: Brain,
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-8 sm:py-8">
      {/* Main 2-column balanced workspace */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 items-stretch">
        {/* Left / Primary Column: Voice Studio */}
        <section className="lg:col-span-7 flex flex-col justify-between rounded-3xl border border-stone-200 bg-white p-6 sm:p-8">
          <div>
            {/* Elder profile & Mode Segmented Bar */}
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between border-b border-stone-100 pb-5">
              <div className="flex items-center gap-4">
                {!avatarError ? (
                  <img
                    src="/src/assets/images/avatar_ravi_ji_1795803045136.jpg"
                    alt={`${preferences.elderName} portrait`}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarError(true)}
                    className="h-14 w-14 rounded-2xl object-cover border border-stone-200 shrink-0"
                  />
                ) : (
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#0F5C59]/10 font-display text-lg font-bold text-[#0F5C59] shrink-0">
                    RJ
                  </div>
                )}
                <div>
                  <h1 className="font-display text-xl sm:text-2xl font-bold text-[#18202F]">
                    Namaste, {preferences.elderName}
                  </h1>
                  <p className="text-sm text-[#475569]">
                    {preferences.preferredLanguage} · {preferences.elderLocation}
                  </p>
                </div>
              </div>

              {/* Mode Switcher */}
              <div
                role="tablist"
                aria-label="Conversation Mode"
                className="flex items-center gap-1 rounded-xl bg-stone-100 p-1 self-start sm:self-auto"
              >
                {(
                  [
                    { id: "checkin", label: "Daily Check-In" },
                    { id: "companion", label: "Companion" },
                    { id: "memory", label: "Memory Keeper" },
                  ] as const
                ).map((tab) => {
                  const active = mode === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onModeChange(tab.id)}
                      className={`min-h-[40px] rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? "bg-white text-[#0F5C59] shadow-xs"
                          : "text-[#475569] hover:text-[#18202F]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Current Companion Prompt & Replay Controls */}
            <div className="mt-6">
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <span className="text-sm font-semibold text-[#0F5C59]">
                  WisprSaarthi asks
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleReplayQuestion}
                    disabled={voiceStatus === "processing"}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-300 bg-[#FAF9F6] px-4 py-2 text-sm font-semibold text-[#18202F] hover:bg-stone-100 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Volume2 className="h-4 w-4 text-[#0F5C59]" />
                    Replay Question
                  </button>
                  {voiceStatus === "speaking" && (
                    <button
                      type="button"
                      onClick={handleStopVoice}
                      className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-[#18202F] hover:bg-stone-50 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <VolumeX className="h-4 w-4" />
                      Stop Voice
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdatePreferences({
                        speechSpeed:
                          preferences.speechSpeed === "slow" ? "normal" : "slow",
                      })
                    }
                    className={`min-h-[44px] rounded-xl border px-3.5 py-2 text-sm font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      preferences.speechSpeed === "slow"
                        ? "border-[#0F5C59] bg-[#0F5C59]/10 text-[#0F5C59]"
                        : "border-stone-200 bg-white text-[#475569] hover:text-[#18202F]"
                    }`}
                  >
                    {preferences.speechSpeed === "slow"
                      ? "Slow Voice: On"
                      : "Slow Voice"}
                  </button>
                </div>
              </div>

              <p
                className={`font-display font-semibold leading-snug text-[#18202F] ${
                  isXLarge ? "text-2xl sm:text-3xl" : "text-xl sm:text-2xl"
                }`}
              >
                “{lastSaarthiTurn?.text || `Good morning, ${preferences.elderName}. How are you feeling today?`}”
              </p>

              {/* Memory Keeper quick prompt choices */}
              {mode === "memory" && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {MEMORY_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handlePickMemoryPrompt(q)}
                      className="min-h-[40px] rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2 text-sm font-medium text-[#18202F] hover:border-[#0F5C59] hover:text-[#0F5C59] cursor-pointer text-left"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Misheard Input Confirmation Prompt (Flow: Misheard Input) */}
            {pendingConfirmationTurn && (
              <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50/70 p-5">
                <p className="text-base sm:text-lg font-semibold text-[#18202F]">
                  {pendingConfirmationTurn.uncertainStatement ||
                    pendingConfirmationTurn.text}
                </p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      handleConfirmDecision(pendingConfirmationTurn.id, "confirmed")
                    }
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#0F5C59] px-5 py-2.5 text-base font-semibold text-white hover:bg-[#0B4744] cursor-pointer"
                  >
                    <Check className="h-5 w-5" />
                    Yes, Correct
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleConfirmDecision(pendingConfirmationTurn.id, "rejected")
                    }
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-base font-semibold text-[#18202F] hover:bg-stone-50 cursor-pointer"
                  >
                    <X className="h-5 w-5" />
                    No
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleConfirmDecision(pendingConfirmationTurn.id, "repeat")
                    }
                    className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-base font-semibold text-[#18202F] hover:bg-stone-50 cursor-pointer"
                  >
                    <RotateCcw className="h-5 w-5" />
                    Repeat
                  </button>
                </div>
              </div>
            )}

            {/* Health & Risk Consent Alert Prompt (Flow 4) */}
            {pendingAlertTurn && (
              <div className="mt-6 rounded-2xl border border-amber-400 bg-amber-50 p-5">
                <div className="flex items-start gap-3">
                  <BellRing className="h-6 w-6 text-amber-700 shrink-0 mt-0.5" />
                  <div>
                    <p className="text-base sm:text-lg font-semibold text-[#18202F]">
                      Notify {preferences.caregiverName} ({preferences.caregiverRelation})?
                    </p>
                    <p className="mt-1 text-base text-[#334155]">
                      WisprSaarthi only alerts your family when you say yes.
                    </p>
                    <div className="mt-4 flex flex-wrap gap-3">
                      <button
                        type="button"
                        onClick={() =>
                          handleAlertConsent(pendingAlertTurn.id, true)
                        }
                        className="min-h-[48px] rounded-xl bg-[#B45309] px-5 py-2.5 text-base font-semibold text-white hover:bg-[#92400E] cursor-pointer"
                      >
                        Yes, Notify {preferences.caregiverName}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleAlertConsent(pendingAlertTurn.id, false)
                        }
                        className="min-h-[48px] rounded-xl border border-stone-300 bg-white px-5 py-2.5 text-base font-semibold text-[#18202F] hover:bg-stone-50 cursor-pointer"
                      >
                        Not Right Now
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Memory Story Save Action */}
            {memoryCandidateTurn && (
              <div className="mt-6 rounded-2xl border border-[#0F5C59]/30 bg-[#0F5C59]/5 p-5 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-base font-semibold text-[#18202F]">
                    Save this memory for {preferences.caregiverName} & family?
                  </p>
                  <p className="text-sm text-[#475569] mt-0.5">
                    WisprSaarthi will create a title, summary, and topic tags automatically.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleSaveMemoryStory}
                  disabled={savingMemory}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl bg-[#0F5C59] px-5 py-2.5 text-base font-semibold text-white hover:bg-[#0B4744] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
                >
                  <BookmarkPlus className="h-5 w-5" />
                  {savingMemory ? "Saving Story..." : "Save to Family Archive"}
                </button>
              </div>
            )}

            {memorySavedNotice && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-base font-medium text-emerald-900 flex items-center justify-between gap-3">
                <span>{memorySavedNotice}</span>
                <button
                  type="button"
                  onClick={() => onNavigate("memories")}
                  className="text-sm font-semibold underline cursor-pointer shrink-0"
                >
                  Open Archive
                </button>
              </div>
            )}

            {errorBanner && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-base text-red-900"
              >
                <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-red-700" />
                <span>{errorBanner}</span>
              </div>
            )}
          </div>

          {/* Central Listening Animation, Live Captions & Giant Mic Button */}
          <div className="mt-8 border-t border-stone-100 pt-6">
            {/* Live Captions Box */}
            <div className="mb-6 min-h-[84px] rounded-2xl border border-stone-200 bg-[#FAF9F6] px-5 py-4 flex flex-col justify-center">
              <div className="flex items-center justify-between gap-4 mb-2">
                <span className="text-xs font-semibold tracking-wide text-[#475569]">
                  {voiceStatus === "listening"
                    ? "Listening — Live Captions"
                    : voiceStatus === "processing"
                      ? "Understanding your words..."
                      : voiceStatus === "speaking"
                        ? "WisprSaarthi is speaking..."
                        : silenceNotice || "Ready when you are"}
                </span>
                <span className="text-xs font-medium text-[#0F5C59]">
                  {preferences.noiseShieldEnabled
                    ? "Noise Shield On"
                    : "Noise Shield Off"}
                </span>
              </div>

              <div className="flex items-center justify-between gap-4">
                <p
                  className={`flex-1 ${
                    isXLarge ? "text-xl" : "text-lg"
                  } font-medium text-[#18202F]`}
                >
                  {liveCaption
                    ? liveCaption
                    : voiceStatus === "listening"
                      ? "Speak naturally in Hindi, English, or your home language..."
                      : restingLater
                        ? "Session paused comfortably. Tap the microphone whenever you wish to talk."
                        : "Tap the large microphone button below and speak naturally."}
                </p>

                {/* Live Audio Waveform */}
                <div
                  aria-hidden="true"
                  className="flex h-12 items-center gap-1 shrink-0"
                >
                  {waveformBars.map((height, i) => (
                    <span
                      key={i}
                      style={{ height: `${height}px` }}
                      className={`w-1.5 rounded-full transition-all duration-100 ${
                        voiceStatus === "listening"
                          ? "bg-[#0F5C59]"
                          : voiceStatus === "speaking"
                            ? "bg-[#B45309]"
                            : "bg-stone-300"
                      }`}
                    />
                  ))}
                </div>
              </div>

              {/* 30-second silence continue/later action */}
              {silencePausePrompt && voiceStatus === "idle" && !restingLater && (
                <div className="mt-3 flex flex-wrap gap-3 pt-2 border-t border-stone-200">
                  <button
                    type="button"
                    onClick={() => {
                      setSilencePausePrompt(false);
                      setSilenceNotice(null);
                      handleToggleMic();
                    }}
                    className="min-h-[44px] rounded-xl bg-[#0F5C59] px-4 py-2 text-sm font-semibold text-white cursor-pointer"
                  >
                    Continue Talking
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSilencePausePrompt(false);
                      setSilenceNotice(null);
                      setRestingLater(true);
                    }}
                    className="min-h-[44px] rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-[#18202F] cursor-pointer"
                  >
                    Continue Later
                  </button>
                </div>
              )}
            </div>

            {/* Large Central Mic Anchor */}
            <div className="flex flex-col items-center gap-4">
              <div className="flex w-full items-center justify-center gap-6">
                <button
                  type="button"
                  onClick={() =>
                    onUpdatePreferences({
                      noiseShieldEnabled: !preferences.noiseShieldEnabled,
                    })
                  }
                  className={`hidden sm:inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold cursor-pointer transition-colors ${
                    preferences.noiseShieldEnabled
                      ? "border-[#0F5C59]/30 bg-[#0F5C59]/8 text-[#0F5C59]"
                      : "border-stone-300 bg-white text-[#475569]"
                  }`}
                >
                  <Shield className="h-4 w-4" />
                  {preferences.noiseShieldEnabled ? "Fan/TV Filter On" : "Filter Off"}
                </button>

                <button
                  type="button"
                  onClick={handleToggleMic}
                  disabled={voiceStatus === "processing"}
                  aria-label={
                    voiceStatus === "listening"
                      ? "Stop listening and send voice"
                      : "Tap to speak to WisprSaarthi"
                  }
                  className={`flex h-28 w-28 flex-col items-center justify-center rounded-full text-white shadow-md transition-transform active:scale-95 cursor-pointer disabled:opacity-60 ${
                    voiceStatus === "listening"
                      ? "bg-[#B45309] ring-8 ring-[#B45309]/20"
                      : "bg-[#0F5C59] hover:bg-[#0B4744] ring-8 ring-[#0F5C59]/12"
                  }`}
                >
                  {voiceStatus === "listening" ? (
                    <Square className="h-9 w-9 fill-current" />
                  ) : (
                    <Mic className="h-10 w-10" />
                  )}
                  <span className="mt-1 text-xs font-bold tracking-wide">
                    {voiceStatus === "listening"
                      ? "Tap to Send"
                      : voiceStatus === "processing"
                        ? "Thinking"
                        : "Tap to Speak"}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowSamplePrompts((v) => !v)}
                  className="hidden sm:inline-flex min-h-[48px] items-center rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-[#18202F] hover:bg-stone-50 cursor-pointer"
                >
                  {showSamplePrompts ? "Hide Sample Phrases" : "Sample Phrases"}
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowSamplePrompts((v) => !v)}
                className="sm:hidden text-sm font-semibold text-[#0F5C59] underline cursor-pointer"
              >
                {showSamplePrompts ? "Hide sample spoken phrases" : "Try sample spoken phrases (no mic needed)"}
              </button>

              {showSamplePrompts && (
                <div className="w-full rounded-2xl border border-stone-200 bg-[#FAF9F6] p-4">
                  <p className="text-xs font-semibold text-[#475569] mb-2.5">
                    Tap any spoken phrase to test mixed-language check-in, risk detection, or memory capture:
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_SPOKEN_SAMPLES.map((sample) => (
                      <button
                        key={sample.label}
                        type="button"
                        disabled={voiceStatus === "processing"}
                        onClick={() =>
                          processUserUtterance(sample.text, sample.modeHint)
                        }
                        className="min-h-[40px] rounded-xl border border-stone-300 bg-white px-3.5 py-2 text-sm font-medium text-[#18202F] hover:border-[#0F5C59] hover:text-[#0F5C59] cursor-pointer text-left"
                      >
                        {sample.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Right Column: Live Wellbeing Indicators + Conversation History */}
        <aside className="lg:col-span-5 flex flex-col gap-6">
          {/* Today's Wellbeing Pulse */}
          <div className="rounded-3xl border border-stone-200 bg-white p-6">
            <div className="flex items-center justify-between gap-4 border-b border-stone-100 pb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-[#18202F]">
                  Today’s Wellbeing Check
                </h2>
                <p className="text-sm text-[#475569] tabular-nums">
                  Updated gently from conversation · {todayWellbeing.updatedAt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate("family")}
                className="text-sm font-semibold text-[#0F5C59] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Family View
              </button>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4">
              {wellbeingRows.map((row) => {
                const Icon = row.icon;
                const isPending = row.value === "Pending";
                const isWarning =
                  row.value === "Missed" ||
                  row.value === "Poor" ||
                  row.value === "Low" ||
                  row.value === "Anxious";
                return (
                  <div
                    key={row.label}
                    className="border-b border-stone-100 pb-3"
                  >
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#475569]">
                      <Icon className="h-4 w-4 text-[#0F5C59]" />
                      <span>{row.label}</span>
                    </div>
                    <p
                      className={`mt-1 text-base font-semibold ${
                        isPending
                          ? "text-stone-400"
                          : isWarning
                            ? "text-[#B45309]"
                            : "text-[#18202F]"
                      }`}
                    >
                      {row.value}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Conversation History */}
          <div className="flex-1 flex flex-col rounded-3xl border border-stone-200 bg-white p-6 min-h-[340px]">
            <div className="flex items-center justify-between border-b border-stone-100 pb-4">
              <h2 className="font-display text-xl font-bold text-[#18202F]">
                Conversation History
              </h2>
              <span className="text-sm text-[#475569] tabular-nums">
                {conversation.length} messages
              </span>
            </div>

            <div className="mt-4 flex-1 space-y-4 overflow-y-auto max-h-[420px] pr-1">
              {conversation.map((turn) => {
                const isUser = turn.role === "user";
                return (
                  <div
                    key={turn.id}
                    className={`flex flex-col ${
                      isUser ? "items-end" : "items-start"
                    }`}
                  >
                    <div
                      className={`max-w-[90%] rounded-2xl px-4 py-3 ${
                        isUser
                          ? "bg-[#0F5C59] text-white"
                          : "bg-[#FAF9F6] border border-stone-200 text-[#18202F]"
                      }`}
                    >
                      <p
                        className={`${
                          isXLarge ? "text-lg" : "text-base"
                        } leading-relaxed`}
                      >
                        {turn.text}
                      </p>
                    </div>
                    <div className="mt-1 flex items-center gap-2 text-xs text-[#475569] tabular-nums">
                      <span>{isUser ? preferences.elderName : "WisprSaarthi"}</span>
                      {turn.languageDetected && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{turn.languageDetected}</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{turn.timestamp}</span>
                    </div>
                  </div>
                );
              })}
              <div ref={transcriptEndRef} />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
};
