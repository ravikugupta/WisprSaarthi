import "dotenv/config";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import {
  createInitialState,
  loadState,
  saveState,
} from "./server/store.ts";
import {
  curateMemoryStory,
  generateVoiceAudio,
  runCompanionTurn,
  transcribeSpokenAudio,
} from "./server/gemini.ts";
import type { ChatTurn, ConversationMode, FamilyAlert, MemoryStory } from "./src/types.ts";

const PORT = 3000;

function formatTime(): string {
  return new Date().toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function formatDate(): string {
  return new Date().toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

function handleApiError(res: express.Response, err: unknown, fallbackMsg: string) {
  console.error(fallbackMsg, err);
  const message =
    err instanceof Error ? err.message : fallbackMsg;
  const status =
    message.includes("API_KEY") || message.includes("GEMINI_API_KEY")
      ? 400
      : message.includes("403") || message.includes("PERMISSION_DENIED")
        ? 403
        : message.includes("429") || message.includes("RESOURCE_EXHAUSTED")
          ? 429
          : 500;
  res.status(status).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "25mb" }));

  // Load persisted state
  let appState = loadState();

  app.get("/api/state", (_req, res) => {
    res.json(appState);
  });

  app.post("/api/transcribe", async (req, res) => {
    try {
      const { audioBase64, mimeType } = req.body as {
        audioBase64?: string;
        mimeType?: string;
      };
      if (!audioBase64) {
        return res.status(400).json({ error: "Missing audio payload." });
      }
      const result = await transcribeSpokenAudio({
        audioBase64,
        mimeType: mimeType || "audio/webm",
        preferredLanguage: appState.preferences.preferredLanguage,
        noiseShieldEnabled: appState.preferences.noiseShieldEnabled,
      });
      res.json(result);
    } catch (err) {
      handleApiError(res, err, "Audio transcription failed");
    }
  });

  app.post("/api/tts", async (req, res) => {
    try {
      const { text, slowMode } = req.body as {
        text?: string;
        slowMode?: boolean;
      };
      if (!text || !text.trim()) {
        return res.status(400).json({ error: "Missing text for voice output." });
      }
      const audioBase64 = await generateVoiceAudio({
        text: text.trim(),
        slowMode:
          typeof slowMode === "boolean"
            ? slowMode
            : appState.preferences.speechSpeed === "slow",
      });
      res.json({ audioBase64, mimeType: "audio/wav" });
    } catch (err) {
      handleApiError(res, err, "Voice generation failed");
    }
  });

  app.post("/api/converse", async (req, res) => {
    try {
      const { userText, mode } = req.body as {
        userText?: string;
        mode?: ConversationMode;
      };
      if (!userText || !userText.trim()) {
        return res.status(400).json({ error: "Missing user speech text." });
      }

      const activeMode: ConversationMode = mode || "checkin";
      const nowTime = formatTime();

      const userTurn: ChatTurn = {
        id: `user-${Date.now()}`,
        role: "user",
        text: userText.trim(),
        timestamp: nowTime,
        mode: activeMode,
      };

      const aiResult = await runCompanionTurn({
        userText: userText.trim(),
        mode: activeMode,
        preferences: appState.preferences,
        history: appState.conversation,
        currentWellbeing: appState.todayWellbeing,
        recentRiskSignals: appState.recentRiskSignals,
      });

      userTurn.languageDetected = aiResult.detectedLanguage;
      userTurn.confidence = aiResult.confidence;

      // Apply wellbeing updates immediately only when confidence is high
      if (aiResult.confidence === "high" && aiResult.wellbeingUpdates) {
        appState.todayWellbeing = {
          ...appState.todayWellbeing,
          ...aiResult.wellbeingUpdates,
          updatedAt: nowTime,
        };
      }

      if (aiResult.riskSignalsDetected.length > 0) {
        const merged = [
          ...aiResult.riskSignalsDetected.map((s) => `Today (${nowTime}): ${s}`),
          ...appState.recentRiskSignals,
        ];
        appState.recentRiskSignals = merged.slice(0, 10);
      }

      const saarthiTurn: ChatTurn = {
        id: `saarthi-${Date.now() + 1}`,
        role: "saarthi",
        text: aiResult.reply,
        timestamp: nowTime,
        mode: activeMode,
        languageDetected: aiResult.detectedLanguage,
        confidence: aiResult.confidence,
        needsConfirmation: aiResult.confidence === "uncertain",
        uncertainStatement: aiResult.uncertainStatement,
        pendingWellbeingPatch:
          aiResult.confidence === "uncertain" ? aiResult.wellbeingUpdates : undefined,
        confirmationStatus:
          aiResult.confidence === "uncertain" ? "pending" : undefined,
        suggestCaregiverAlert: aiResult.suggestCaregiverAlert,
        alertSummaryForFamily: aiResult.alertSummaryForFamily,
        alertQuotes: aiResult.alertQuotes,
        alertConsentStatus: aiResult.suggestCaregiverAlert ? "pending" : undefined,
      };

      appState.conversation = [...appState.conversation, userTurn, saarthiTurn];
      saveState(appState);

      res.json({
        state: appState,
        saarthiTurn,
        isMemoryStoryCandidate: aiResult.isMemoryStoryCandidate,
      });
    } catch (err) {
      handleApiError(res, err, "Companion conversation failed");
    }
  });

  app.post("/api/wellbeing/confirm", (req, res) => {
    const { turnId, decision } = req.body as {
      turnId: string;
      decision: "confirmed" | "rejected";
    };

    const target = appState.conversation.find((t) => t.id === turnId);
    if (!target) {
      return res.status(404).json({ error: "Turn not found." });
    }

    target.confirmationStatus = decision;
    const nowTime = formatTime();

    if (decision === "confirmed" && target.pendingWellbeingPatch) {
      appState.todayWellbeing = {
        ...appState.todayWellbeing,
        ...target.pendingWellbeingPatch,
        updatedAt: nowTime,
      };
      appState.conversation.push({
        id: `saarthi-conf-${Date.now()}`,
        role: "saarthi",
        text: `Thank you for confirming, ${appState.preferences.elderName}. I have noted that gently for today.`,
        timestamp: nowTime,
        mode: target.mode,
      });
    } else if (decision === "rejected") {
      appState.conversation.push({
        id: `saarthi-rej-${Date.now()}`,
        role: "saarthi",
        text: `Got it, thank you for correcting me, ${appState.preferences.elderName}. Could you tell me again in your own words?`,
        timestamp: nowTime,
        mode: target.mode,
      });
    }

    saveState(appState);
    res.json({ state: appState });
  });

  app.post("/api/alerts/respond", (req, res) => {
    const { turnId, consent } = req.body as {
      turnId: string;
      consent: boolean;
    };

    const target = appState.conversation.find((t) => t.id === turnId);
    if (target) {
      target.alertConsentStatus = consent ? "approved" : "declined";
    }

    const nowTime = formatTime();

    if (consent) {
      const newAlert: FamilyAlert = {
        id: `alert-${Date.now()}`,
        severity: "urgent",
        reason: "Wellbeing check requested with Ravi ji's consent",
        quotes: target?.alertQuotes || ["Mentioned feeling unwell during check-in"],
        summary:
          target?.alertSummaryForFamily ||
          `${appState.preferences.elderName} shared health or wellbeing concerns and asked WisprSaarthi to inform ${appState.preferences.caregiverName}.`,
        consentGiven: true,
        createdAt: `Today · ${nowTime}`,
        status: "pending_verification",
      };
      appState.alerts = [newAlert, ...appState.alerts];
      appState.conversation.push({
        id: `saarthi-alert-${Date.now()}`,
        role: "saarthi",
        text: `I have sent a caring update to ${appState.preferences.caregiverName} in ${appState.preferences.caregiverLocation} with your permission. Take rest, ${appState.preferences.elderName}.`,
        timestamp: nowTime,
        mode: "checkin",
      });
    } else {
      appState.conversation.push({
        id: `saarthi-noalert-${Date.now()}`,
        role: "saarthi",
        text: `Alright, ${appState.preferences.elderName}. I will not send any message right now — you are always in control. I am right here if you need me.`,
        timestamp: nowTime,
        mode: "checkin",
      });
    }

    saveState(appState);
    res.json({ state: appState });
  });

  app.patch("/api/alerts/:id", (req, res) => {
    const { id } = req.params;
    const { status } = req.body as {
      status: "verified" | "resolved";
    };
    const alert = appState.alerts.find((a) => a.id === id);
    if (!alert) {
      return res.status(404).json({ error: "Alert not found." });
    }
    alert.status = status;
    alert.verifiedBy =
      status === "verified"
        ? `${appState.preferences.caregiverName} (Verified)`
        : `${appState.preferences.caregiverName} (Resolved)`;
    saveState(appState);
    res.json({ state: appState });
  });

  app.post("/api/memories/process", async (req, res) => {
    try {
      const { transcript, promptQuestion, language, audioDataUrl, durationLabel } =
        req.body as {
          transcript: string;
          promptQuestion: string;
          language: string;
          audioDataUrl?: string;
          durationLabel?: string;
        };

      if (!transcript || !transcript.trim()) {
        return res.status(400).json({ error: "Cannot save an empty memory story." });
      }

      const curated = await curateMemoryStory({
        transcript: transcript.trim(),
        promptQuestion: promptQuestion || "Personal life memory",
        language: language || appState.preferences.preferredLanguage,
      });

      const newMemory: MemoryStory = {
        id: `mem-${Date.now()}`,
        title: curated.title,
        summary: curated.summary,
        transcript: transcript.trim(),
        promptQuestion: promptQuestion || "Personal life memory",
        language: language || appState.preferences.preferredLanguage,
        tags: curated.tags,
        recordedAt: formatDate(),
        durationLabel: durationLabel || "1 min 10 sec",
        audioDataUrl,
      };

      appState.memories = [newMemory, ...appState.memories];
      saveState(appState);
      res.json({ memory: newMemory, state: appState });
    } catch (err) {
      handleApiError(res, err, "Memory curation failed");
    }
  });

  app.patch("/api/preferences", (req, res) => {
    appState.preferences = {
      ...appState.preferences,
      ...req.body,
    };
    saveState(appState);
    res.json({ state: appState });
  });

  app.post("/api/session/reset", (req, res) => {
    const mode: ConversationMode = (req.body?.mode as ConversationMode) || "checkin";
    const nowTime = formatTime();
    const greetingByMode: Record<ConversationMode, string> = {
      checkin: `Good morning, ${appState.preferences.elderName}. How are you feeling today? Did you sleep well last night?`,
      companion: `Namaste ${appState.preferences.elderName}. It is lovely to talk with you. What made you smile today?`,
      memory: `${appState.preferences.elderName}, I would love to preserve one of your stories for ${appState.preferences.caregiverName} and the grandchildren. What was your very first job like?`,
    };

    appState.conversation = [
      {
        id: `saarthi-reset-${Date.now()}`,
        role: "saarthi",
        text: greetingByMode[mode],
        timestamp: nowTime,
        mode,
        languageDetected: "English",
        confidence: "high",
      },
    ];
    saveState(appState);
    res.json({ state: appState });
  });

  app.post("/api/demo/reset-all", (_req, res) => {
    appState = createInitialState();
    saveState(appState);
    res.json({ state: appState });
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("/{*path}", (_req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`WisprSaarthi server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer();
