import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import type {
  ChatTurn,
  ConversationMode,
  MemoryTag,
  SupportedLanguage,
  UserPreferences,
  WellbeingSnapshot,
} from "../src/types.ts";

let client: GoogleGenAI | null = null;

function getAI(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured in environment secrets.");
  }
  if (!client) {
    client = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return client;
}

export async function transcribeSpokenAudio(params: {
  audioBase64: string;
  mimeType: string;
  preferredLanguage: SupportedLanguage;
  noiseShieldEnabled: boolean;
}): Promise<{ transcript: string; isUnclear: boolean }> {
  const ai = getAI();

  const response = await ai.models.generateContent({
    model: "gemini-3.5-transcribe",
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: params.mimeType || "audio/webm",
            data: params.audioBase64,
          },
        },
        {
          text: `Transcribe the spoken audio verbatim. The speaker is an elderly Indian user (${params.preferredLanguage}) who may speak English, Hindi, Kannada, Tamil, Telugu, Marathi, Bengali, Malayalam, or natural mixed code-switching (like Hinglish, Tanglish, Kanglish). Preserve mixed words accurately in Latin script or natural script without translating. ${
            params.noiseShieldEnabled
              ? "Ignore steady background ceiling fan, TV, or street traffic noise and focus only on the human voice."
              : ""
          } If there is no clear speech or it is completely unintelligible, respond with exactly [UNCLEAR_AUDIO].`,
        },
      ],
    },
  });

  const text = (response.text ?? "").trim();
  const isUnclear =
    !text ||
    text === "[UNCLEAR_AUDIO]" ||
    text.toLowerCase().includes("[unclear");

  return {
    transcript: isUnclear ? "" : text,
    isUnclear,
  };
}

export interface ConverseResult {
  reply: string;
  detectedLanguage: string;
  confidence: "high" | "uncertain" | "low";
  uncertainStatement?: string;
  wellbeingUpdates?: Partial<WellbeingSnapshot>;
  riskSignalsDetected: string[];
  suggestCaregiverAlert: boolean;
  alertSummaryForFamily?: string;
  alertQuotes?: string[];
  isMemoryStoryCandidate: boolean;
}

export async function runCompanionTurn(params: {
  userText: string;
  mode: ConversationMode;
  preferences: UserPreferences;
  history: ChatTurn[];
  currentWellbeing: WellbeingSnapshot;
  recentRiskSignals: string[];
}): Promise<ConverseResult> {
  const ai = getAI();

  const recentHistoryText = params.history
    .slice(-8)
    .map((t) => `${t.role === "saarthi" ? "WisprSaarthi" : params.preferences.elderName}: ${t.text}`)
    .join("\n");

  const systemInstruction = `You are WisprSaarthi, a warm, respectful, voice-first AI companion for ${params.preferences.elderName} (an elderly Indian citizen living alone in ${params.preferences.elderLocation} whose ${params.preferences.caregiverRelation.toLowerCase()} ${params.preferences.caregiverName} lives in ${params.preferences.caregiverLocation}).

Core persona & rules:
1. Speak like a caring, respectful family friend — never robotic, never clinical, never condescending. Use "${params.preferences.elderName}" naturally.
2. Language & Code-Switching: Preferred language setting is "${params.preferences.preferredLanguage}". Automatically match ${params.preferences.elderName}'s speaking style and language mix (English, Hindi/Hinglish, Kannada/Kanglish, Tamil/Tanglish, Telugu, Marathi, Bengali, Malayalam). Never force them to switch languages. Keep replies concise (2 to 3 clear, natural sentences) so they are effortless to hear and read in large text.
3. Mode behavior:
   - "checkin": Gently gather wellbeing updates on mood, sleep quality/hours, medication adherence, physical activity (walk/outdoors), and social interaction, asking ONE natural follow-up question at a time.
   - "companion": Warm friendly conversation ("What made you smile today?", "Did you talk to friends or family this week?", "What are you looking forward to tomorrow?").
   - "memory": Encourage life stories ("What was your first job?", "What was your childhood village like?", "How did your family celebrate Diwali?", "What advice would you like to give your grandchildren?"). If the user shares a meaningful personal story or memory (>= 15 words), set isMemoryStoryCandidate=true and ask if they'd like to save it to the Family Memory Library (or celebrate the memory warmly).
4. Misheard / Uncertain Health Information Confirmation:
   - If the user's message contains an important health/medication lapse (like "forgot medicine", "missed tablet", "medicine bhool gaya", "dizzy", "chakkar") OR has ambiguous/garbled phrasing, set confidence="uncertain" and provide uncertainStatement as a clear yes/no confirmation question, e.g. "I heard that you forgot to take your medicine today. Is that correct?". Also set reply to that confirmation question so WisprSaarthi speaks it naturally. Do NOT assume it is confirmed until confirmed, though still return the candidate wellbeingUpdates so the app can apply them once confirmed!
   - If the audio/text seems gibberish or completely unclear, set confidence="low" and set reply="I couldn't hear that clearly. Could you please repeat that slowly?".
5. Health & Risk Detection:
   - Monitor for phrases like "I forgot again", "I feel lonely", "haven't spoken to anyone", "I feel dizzy", "missed my medicines", "weak", "chakkar".
   - Recent risk signals already noted: ${JSON.stringify(params.recentRiskSignals)}.
   - If concerning symptoms appear repeatedly across turns/days OR an acute health symptom (dizziness, falling, repeated missed medication, persistent loneliness) appears, set suggestCaregiverAlert=true and in your reply gently ask: "You have mentioned [brief empathetic observation]. Would you like me to notify your ${params.preferences.caregiverRelation.toLowerCase()} ${params.preferences.caregiverName}?" (Remember: never notify without consent!).`;

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Current mode: ${params.mode}
Current today wellbeing state: ${JSON.stringify(params.currentWellbeing)}
Recent conversation:
${recentHistoryText}

Latest spoken input from ${params.preferences.elderName}:
"${params.userText}"`,
    config: {
      systemInstruction,
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          reply: {
            type: Type.STRING,
            description: "Warm, concise spoken response for the elderly user (2-3 sentences max).",
          },
          detectedLanguage: {
            type: Type.STRING,
            description: "Detected language or mix, e.g. 'Hindi & English', 'Tamil & English', 'English'.",
          },
          confidence: {
            type: Type.STRING,
            enum: ["high", "uncertain", "low"],
          },
          uncertainStatement: {
            type: Type.STRING,
            description: "Confirmation question if confidence is uncertain.",
          },
          mood: {
            type: Type.STRING,
            enum: ["Positive", "Calm", "Low", "Anxious", "Unchanged"],
          },
          sleepQuality: {
            type: Type.STRING,
            enum: ["Good", "Fair", "Poor", "Unchanged"],
          },
          sleepHours: {
            type: Type.STRING,
            description: "Hours slept if mentioned, else empty string.",
          },
          medicationTaken: {
            type: Type.STRING,
            enum: ["Yes", "Missed", "Unsure", "Unchanged"],
          },
          medicationNote: {
            type: Type.STRING,
            description: "Short note about medication if mentioned, else empty string.",
          },
          physicalActivity: {
            type: Type.STRING,
            enum: ["Active", "Light", "Indoors", "Unchanged"],
          },
          socialInteraction: {
            type: Type.STRING,
            enum: ["High", "Moderate", "Low", "Unchanged"],
          },
          memoryConcerns: {
            type: Type.STRING,
            description: "Short description if memory slip mentioned, else empty string.",
          },
          riskSignalsDetected: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
          suggestCaregiverAlert: {
            type: Type.BOOLEAN,
          },
          alertSummaryForFamily: {
            type: Type.STRING,
            description: "Concise, reassuring summary for family caregiver if alert is suggested.",
          },
          isMemoryStoryCandidate: {
            type: Type.BOOLEAN,
          },
        },
        required: [
          "reply",
          "detectedLanguage",
          "confidence",
          "riskSignalsDetected",
          "suggestCaregiverAlert",
          "isMemoryStoryCandidate",
        ],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? "{}").trim());

  const wellbeingUpdates: Partial<WellbeingSnapshot> = {};
  if (parsed.mood && parsed.mood !== "Unchanged") wellbeingUpdates.mood = parsed.mood;
  if (parsed.sleepQuality && parsed.sleepQuality !== "Unchanged")
    wellbeingUpdates.sleepQuality = parsed.sleepQuality;
  if (parsed.sleepHours && parsed.sleepHours.trim())
    wellbeingUpdates.sleepHours = parsed.sleepHours.trim();
  if (parsed.medicationTaken && parsed.medicationTaken !== "Unchanged")
    wellbeingUpdates.medicationTaken = parsed.medicationTaken;
  if (parsed.medicationNote && parsed.medicationNote.trim())
    wellbeingUpdates.medicationNote = parsed.medicationNote.trim();
  if (parsed.physicalActivity && parsed.physicalActivity !== "Unchanged")
    wellbeingUpdates.physicalActivity = parsed.physicalActivity;
  if (parsed.socialInteraction && parsed.socialInteraction !== "Unchanged")
    wellbeingUpdates.socialInteraction = parsed.socialInteraction;
  if (parsed.memoryConcerns && parsed.memoryConcerns.trim())
    wellbeingUpdates.memoryConcerns = parsed.memoryConcerns.trim();

  return {
    reply: parsed.reply,
    detectedLanguage: parsed.detectedLanguage || "English",
    confidence: parsed.confidence || "high",
    uncertainStatement: parsed.uncertainStatement || undefined,
    wellbeingUpdates:
      Object.keys(wellbeingUpdates).length > 0 ? wellbeingUpdates : undefined,
    riskSignalsDetected: Array.isArray(parsed.riskSignalsDetected)
      ? parsed.riskSignalsDetected
      : [],
    suggestCaregiverAlert: Boolean(parsed.suggestCaregiverAlert),
    alertSummaryForFamily: parsed.alertSummaryForFamily || undefined,
    alertQuotes:
      Array.isArray(parsed.riskSignalsDetected) && parsed.riskSignalsDetected.length > 0
        ? [params.userText]
        : undefined,
    isMemoryStoryCandidate: Boolean(parsed.isMemoryStoryCandidate),
  };
}

export async function generateVoiceAudio(params: {
  text: string;
  slowMode: boolean;
}): Promise<string> {
  const ai = getAI();

  const stylePrompt = params.slowMode
    ? "Warm, gentle, respectful Indian companion speaking slowly, clearly, and soothingly for an elderly listener"
    : "Warm, respectful, affectionate companion speaking clearly and naturally";

  const response = await ai.models.generateContent({
    model: "gemini-3.8-flash-lite-tts",
    contents: [
      {
        role: "user",
        parts: [
          {
            text: params.text,
            speechMetadata: {
              style: stylePrompt,
            },
          },
        ],
      },
    ],
    config: {
      responseModalities: ["AUDIO"],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: "Kore" },
        },
      },
    },
  });

  const base64Audio =
    response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

  if (!base64Audio) {
    throw new Error("TTS audio generation returned no audio data.");
  }

  return base64Audio;
}

export async function curateMemoryStory(params: {
  transcript: string;
  promptQuestion: string;
  language: string;
}): Promise<{
  title: string;
  summary: string;
  tags: MemoryTag[];
}> {
  const ai = getAI();

  const response = await ai.models.generateContent({
    model: "gemini-4-hydrogen",
    contents: `Prompt asked: "${params.promptQuestion}"
Language spoken: ${params.language}
Spoken story transcript:
"${params.transcript}"

Create a warm, dignified heirloom entry for the Family Memory Library.`,
    config: {
      systemInstruction:
        "You curate spoken life stories from Indian senior citizens into a Family Memory Archive. Generate a heartfelt title, a 2-sentence summary for children and grandchildren, and 1 to 3 matching tags strictly from the allowed enum.",
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          title: {
            type: Type.STRING,
            description: "Short evocative story title (4-9 words).",
          },
          summary: {
            type: Type.STRING,
            description: "Warm 2-sentence summary capturing the heart of the story.",
          },
          tags: {
            type: Type.ARRAY,
            items: {
              type: Type.STRING,
              enum: [
                "Childhood",
                "Career",
                "Family",
                "Festivals",
                "Life Lessons",
                "Historical Events",
              ],
            },
          },
        },
        required: ["title", "summary", "tags"],
      },
    },
  });

  const parsed = JSON.parse((response.text ?? "{}").trim());
  return {
    title: parsed.title || "Cherished Family Memory",
    summary: parsed.summary || params.transcript,
    tags:
      Array.isArray(parsed.tags) && parsed.tags.length > 0
        ? (parsed.tags as MemoryTag[])
        : ["Family"],
  };
}
