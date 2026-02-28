export enum Style {
  DIRECT = "direct",
  SOCRATIC = "socratic",
}

export enum Detail {
  SHORT = "short",
  MEDIUM = "medium",
  LONG = "long",
}

export enum Tone {
  ENCOURAGING = "encouraging",
  NEUTRAL = "neutral",
  FORMAL = "formal",
}


export interface ProfileReview {
  global_level: number;        // 1-5
  confidence: number;          // 0.0-1.0
  topic_levels: Record<string, number>;
  strengths: string[];
  difficulties: string[];
  preferences: {
    style: Style;
    detail: Detail;
    tone: Tone;
  };
  summary: string;
}


export enum SenderType {
    STUDENT = "student",
    TUTOR = "tutor"
}
    

export enum QuestionType {
    TRUE_FALSE = "true_false",
    MULTIPLE_CHOICE = "multiple_choice",
    SHORT_ANSWER = "short_answer",
    OPEN_ENDED = "open_ended"
}


export enum AgentForwardingType {
    EXPLANATION = "explanation",
    EXERCISE = "exercise",
    CORRECTION = "correction",
    REPHRASING = "rephrasing",
    OTHER = "other"
}
