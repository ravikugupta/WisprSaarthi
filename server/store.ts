import fs from "fs";
import path from "path";
import type { AppState } from "../src/types.ts";

const DATA_DIR = path.resolve(process.cwd(), "data");
const STATE_FILE = path.join(DATA_DIR, "wisprsaarthi-state.json");

export function createInitialState(): AppState {
  const now = new Date();
  const timeStr = now.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });

  return {
    preferences: {
      elderName: "Ravi ji",
      elderLocation: "Mysuru",
      caregiverName: "Meera",
      caregiverLocation: "Bengaluru",
      caregiverRelation: "Daughter",
      preferredLanguage: "Mixed (Auto)",
      textSize: "large",
      speechSpeed: "normal",
      noiseShieldEnabled: true,
      shareWellbeingWithFamily: true,
      shareMemoriesWithFamily: true,
      requireConsentBeforeAlert: true,
    },
    todayWellbeing: {
      mood: "Pending",
      sleepQuality: "Pending",
      sleepHours: "Pending",
      medicationTaken: "Pending",
      medicationNote: "Waiting for morning check-in",
      physicalActivity: "Pending",
      socialInteraction: "Pending",
      memoryConcerns: "None noted",
      updatedAt: timeStr,
    },
    weeklyLogs: [
      {
        day: "Sat",
        dateLabel: "21 Nov",
        mood: "Positive",
        sleepHours: 7,
        medicationTaken: true,
        socialInteraction: "High",
        walkedOutside: true,
        memoryNote: "Chatted with neighbour Sharma ji at the park",
      },
      {
        day: "Sun",
        dateLabel: "22 Nov",
        mood: "Positive",
        sleepHours: 7.5,
        medicationTaken: true,
        socialInteraction: "High",
        walkedOutside: true,
        memoryNote: "Video call with grandson Aarav",
      },
      {
        day: "Mon",
        dateLabel: "23 Nov",
        mood: "Calm",
        sleepHours: 6.5,
        medicationTaken: true,
        socialInteraction: "Moderate",
        walkedOutside: true,
        memoryNote: "Morning walk and temple visit",
      },
      {
        day: "Tue",
        dateLabel: "24 Nov",
        mood: "Calm",
        sleepHours: 6,
        medicationTaken: true,
        socialInteraction: "Low",
        walkedOutside: false,
        memoryNote: "Stayed indoors due to rain",
      },
      {
        day: "Wed",
        dateLabel: "25 Nov",
        mood: "Low",
        sleepHours: 5.5,
        medicationTaken: false,
        socialInteraction: "Low",
        walkedOutside: false,
        memoryNote: "Mentioned misplacing afternoon blood pressure strip",
      },
      {
        day: "Thu",
        dateLabel: "26 Nov",
        mood: "Calm",
        sleepHours: 6.5,
        medicationTaken: true,
        socialInteraction: "Moderate",
        walkedOutside: true,
        memoryNote: "Recorded schoolteacher career story",
      },
    ],
    memories: [
      {
        id: "mem-1",
        title: "My First Job as a Village Schoolteacher",
        summary:
          "Ravi ji remembers cycling nine kilometres each morning in 1975 to teach science to forty children under a neem tree courtyard, earning his very first salary of 240 rupees and buying a silk saree for his mother.",
        transcript:
          "1975 mein meri pehli posting Channapatna ke paas ek chhote school mein hui thi. Subah 6 baje cycle lekar nikalta tha, aur pehli salary 240 rupaye mili thi. Sabse pehle Maa ke liye ek saree aur Pitaji ke liye chashma liya tha. Bachche aaj bhi kabhi milte hain toh pair chhoote hain — wahi asli kamai hai.",
        promptQuestion: "What was your first job?",
        language: "Hindi & English",
        tags: ["Career", "Family", "Life Lessons"],
        recordedAt: "26 Nov 2026",
        durationLabel: "2 min 15 sec",
        imageUrl: "/src/assets/images/memory_first_job_1795803046429.jpg",
      },
      {
        id: "mem-2",
        title: "Clay Diyas and Grandma's Besan Ladoo on Diwali",
        summary:
          "A cherished childhood memory of lining fifty earthen lamps along the stone veranda while grandmother rolled warm besan ladoos in brass platters before evening aarti.",
        transcript:
          "Hum log Diwali se teen din pehle mitti ke diye paani mein bhigote the so they wouldn't drink too much oil. Dadi kitchen mein garam besan ke ladoo banati thi, aur pura aangan gende ke phoolon se saja hota tha. Evening aarti ke baad sab neighbours ek doosre ke ghar mithai dene jaate the.",
        promptQuestion: "How did your family celebrate Diwali when you were young?",
        language: "Hindi & English",
        tags: ["Festivals", "Childhood", "Family"],
        recordedAt: "22 Nov 2026",
        durationLabel: "1 min 48 sec",
        imageUrl: "/src/assets/images/memory_diwali_childhood_1795803046133.jpg",
      },
      {
        id: "mem-3",
        title: "Monsoon Mornings on the Ancestral Veranda",
        summary:
          "Ravi ji recalls waking up to rain drumming on Mangalore roof tiles, drinking hot brass-tumbler filter coffee with his father, and listening to Vividh Bharati on the valve radio.",
        transcript:
          "Monsoon aate hi hamare gaon ke veranda mein baithne ka alag maza tha. Pitaji aur main subah garam filter coffee peete the, aur radio par Vividh Bharati bajta tha. I want my grandchildren to remember that slowing down and listening to rain is also a blessing.",
        promptQuestion: "What was your childhood village like?",
        language: "English & Hindi",
        tags: ["Childhood", "Life Lessons"],
        recordedAt: "18 Nov 2026",
        durationLabel: "1 min 55 sec",
        imageUrl: "/src/assets/images/memory_village_monsoon_1795803046885.jpg",
      },
    ],
    alerts: [
      {
        id: "alert-seed-1",
        severity: "attention",
        reason: "Missed afternoon tablet & quiet indoor day",
        quotes: ["I couldn't find my afternoon medicine strip today."],
        summary:
          "On Wednesday afternoon, Ravi ji mentioned misplacing his blood pressure tablet strip and staying indoors due to rain. He agreed to share a gentle reminder with Meera.",
        consentGiven: true,
        createdAt: "25 Nov 2026 · 4:15 PM",
        status: "verified",
        verifiedBy: "Meera (Called at 5:10 PM)",
      },
    ],
    conversation: [
      {
        id: "turn-greeting",
        role: "saarthi",
        text: "Good morning, Ravi ji. How are you feeling today? Did you get a restful sleep last night?",
        timestamp: timeStr,
        mode: "checkin",
        languageDetected: "English",
        confidence: "high",
      },
    ],
    recentRiskSignals: ["25 Nov: Misplaced afternoon medicine strip"],
  };
}

export function loadState(): AppState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STATE_FILE)) {
      const initial = createInitialState();
      fs.writeFileSync(STATE_FILE, JSON.stringify(initial, null, 2), "utf-8");
      return initial;
    }
    const raw = fs.readFileSync(STATE_FILE, "utf-8");
    return JSON.parse(raw) as AppState;
  } catch (err) {
    console.error("Failed to load persisted state, using fresh seed:", err);
    return createInitialState();
  }
}

export function saveState(state: AppState): void {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), "utf-8");
  } catch (err) {
    console.error("Failed to persist state:", err);
  }
}
