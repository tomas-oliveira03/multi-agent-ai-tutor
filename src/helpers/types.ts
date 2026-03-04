export enum Style {
  DIRECT = "direct",
  SOCRATIC = "socratic",
}

export enum BloomLevel {
    REMEMBER = "remember",
    UNDERSTAND = "understand",
    APPLY = "apply",
    ANALYZE = "analyze",
    EVALUATE = "evaluate",
    CREATE = "create"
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

export enum QuestionStatus {
    PENDING = "pending",
    ANSWERED = "answered",
    SKIPPED = "skipped"
}

export interface TrueFalseAnswer {
    correct_option: boolean;
}

export interface MultipleChoiceOption {
    id: string;
    text: string;
}

export interface MultipleChoiceAnswer {
    options: MultipleChoiceOption[];
    correct_option_id: string;
}

export interface OpenAnswer {
    example_of_correct_answer: string;
}

export type QuestionAnswer = TrueFalseAnswer | MultipleChoiceAnswer | OpenAnswer;


export enum ActionType {
    EXPLANATION = "explanation",
    EXERCISE = "exercise",
    CORRECTION = "correction",
    REPHRASING = "rephrasing",
    OTHER = "other"
}

export enum AgentForwardingType {
    EXPLANATION_AGENT = "explanation_agent",
    GRADER_AGENT = "grader_agent",
    EXERCISE_AGENT = "exercise_agent",
    GENERIC_FALLBACK = "generic_fallback",
}
