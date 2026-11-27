export type SupportedLanguage =
  | 'Mixed (Auto)'
  | 'English'
  | 'Hindi'
  | 'Kannada'
  | 'Tamil'
  | 'Telugu'
  | 'Marathi'
  | 'Bengali'
  | 'Malayalam';

export type ConversationMode = 'checkin' | 'companion' | 'memory';

export type MemoryTag =
  | 'Childhood'
  | 'Career'
  | 'Family'
  | 'Festivals'
  | 'Life Lessons'
  | 'Historical Events';

export interface WellbeingSnapshot {
  mood: 'Positive' | 'Calm' | 'Low' | 'Anxious' | 'Pending';
  sleepQuality: 'Good' | 'Fair' | 'Poor' | 'Pending';
  sleepHours: string;
  medicationTaken: 'Yes' | 'Missed' | 'Unsure' | 'Pending';
  medicationNote: string;
  physicalActivity: 'Active' | 'Light' | 'Indoors' | 'Pending';
  socialInteraction: 'High' | 'Moderate' | 'Low' | 'Pending';
  memoryConcerns: string;
  updatedAt: string;
}

export interface MemoryStory {
  id: string;
  title: string;
  summary: string;
  transcript: string;
  promptQuestion: string;
  language: string;
  tags: MemoryTag[];
  recordedAt: string;
  durationLabel: string;
  imageUrl?: string;
  audioDataUrl?: string;
}

export interface FamilyAlert {
  id: string;
  severity: 'attention' | 'urgent';
  reason: string;
  quotes: string[];
  summary: string;
  consentGiven: boolean;
  createdAt: string;
  status: 'pending_verification' | 'verified' | 'resolved';
  verifiedBy?: string;
}

export interface ChatTurn {
  id: string;
  role: 'saarthi' | 'user';
  text: string;
  timestamp: string;
  mode: ConversationMode;
  languageDetected?: string;
  confidence?: 'high' | 'uncertain' | 'low';
  needsConfirmation?: boolean;
  uncertainStatement?: string;
  pendingWellbeingPatch?: Partial<WellbeingSnapshot>;
  confirmationStatus?: 'pending' | 'confirmed' | 'rejected';
  suggestCaregiverAlert?: boolean;
  alertSummaryForFamily?: string;
  alertQuotes?: string[];
  alertConsentStatus?: 'pending' | 'approved' | 'declined';
}

export interface WeeklyDayLog {
  day: string;
  dateLabel: string;
  mood: 'Positive' | 'Calm' | 'Low' | 'Anxious';
  sleepHours: number;
  medicationTaken: boolean;
  socialInteraction: 'High' | 'Moderate' | 'Low';
  walkedOutside: boolean;
  memoryNote: string;
}

export interface UserPreferences {
  elderName: string;
  elderLocation: string;
  caregiverName: string;
  caregiverLocation: string;
  caregiverRelation: string;
  preferredLanguage: SupportedLanguage;
  textSize: 'large' | 'xlarge';
  speechSpeed: 'normal' | 'slow';
  noiseShieldEnabled: boolean;
  shareWellbeingWithFamily: boolean;
  shareMemoriesWithFamily: boolean;
  requireConsentBeforeAlert: boolean;
}

export interface AppState {
  preferences: UserPreferences;
  todayWellbeing: WellbeingSnapshot;
  weeklyLogs: WeeklyDayLog[];
  memories: MemoryStory[];
  alerts: FamilyAlert[];
  conversation: ChatTurn[];
  recentRiskSignals: string[];
}
