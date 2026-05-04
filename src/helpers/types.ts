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

export enum RequestedItemsStatus {
    MATCHED = "matched",
    ANY = "any",
    NOT_SUPPORTED = "not_supported",
}

export interface QuestionSelectorResult {
    topicStatus: RequestedItemsStatus;
    topics: string[] | null;
    typeStatus: RequestedItemsStatus;
    types: QuestionType[] | null;
}

export enum QuestionStatus {
    PENDING = "pending",
    ANSWERED = "answered",
    SKIPPED = "skipped"
}

export enum QuestionGradeLabel {
    CORRECT = "correct",
    PARTIAL = "partial",
    INCORRECT = "incorrect",
}

export interface TrueFalseAnswer {
    correctOption: boolean;
}

export interface MultipleChoiceOption {
    id: string;
    text: string;
}

export interface MultipleChoiceAnswer {
    options: MultipleChoiceOption[];
    correctOptionId: string;
}

export interface OpenAnswer {
    exampleOfCorrectAnswer: string;
}

export type QuestionAnswer = TrueFalseAnswer | MultipleChoiceAnswer | OpenAnswer;


export enum ActionType {
    EXPLANATION = "explanation",
    EXERCISE = "exercise",
    CORRECTION = "correction",
    REPHRASING = "rephrasing",
    SOCIAL = "social",
    OUT_OF_SCOPE = "out_of_scope",
    HINT = "hint",
    OTHER = "other"
}

export enum AgentForwardingType {
    EXPLANATION_AGENT = "explanation_agent",
    GRADER_AGENT = "grader_agent",
    HINT_AGENT = "hint_agent",
    EXERCISE_AGENT = "exercise_agent",
    SOCIAL_AGENT = "social_agent",
    OUT_OF_SCOPE_FALLBACK = "out_of_scope_fallback",
    GENERIC_FALLBACK = "generic_fallback",
}

export enum MemoryConsolidationJobStatus {
    PENDING = "pending",
    PROCESSING = "processing",
    COMPLETED = "completed",
    FAILED = "failed",
}

export enum MemoryItemKind {
    PREFERENCE = "preference",
    GOAL = "goal",
    MISCONCEPTION = "misconception",
    STRENGTH = "strength",
    DIFFICULTY = "difficulty",
    TOPIC_INTEREST = "topic_interest",
    CONVERSATION_CALLBACK = "conversation_callback",
}

export enum MemoryItemState {
    ACTIVE = "active",
    WEAK = "weak",
    ARCHIVED = "archived",
}


export enum MemoryAgentName {
    EXPLANATION = "explanation",
    ORCHESTRATOR = "orchestrator",
    SOCIAL = "social",
    HINT = "hint",
    PROFILING = "profiling",
}
