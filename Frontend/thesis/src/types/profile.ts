export const Style = {
  DIRECT: "direct",
  SOCRATIC: "socratic",
} as const;
export type Style = typeof Style[keyof typeof Style];

export const Detail = {
  SHORT: "short",
  MEDIUM: "medium",
  LONG: "long",
} as const;
export type Detail = typeof Detail[keyof typeof Detail];

export const Tone = {
  ENCOURAGING: "encouraging",
  NEUTRAL: "neutral",
  FORMAL: "formal",
} as const;
export type Tone = typeof Tone[keyof typeof Tone];


export interface ProfileHistoryEntry {
  id: string;
  userId: string;
  globalLevel: number;
  confidence: number;
  topicLevels: Record<string, number>;
  strengths: string[];
  difficulties: string[];
  preferedStyle: typeof Style[keyof typeof Style];
  preferedDetail: typeof Detail[keyof typeof Detail];
  preferedTone: typeof Tone[keyof typeof Tone];
  summary: string;
  createdAt: string;
}
