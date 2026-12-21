import { Message } from "@/db/entities/Message";
import { ChatRole, GradeLabel as GradeLabelBaml, QuestionType as QuestionTypeBaml } from "@/baml/baml_client";
import type { ChatMessage, ExplanationAgentInput, GradeRequest, HintAgentInput, ProfileAgentInput, QuestionData, QuestionPayload, RecentQuestionPerformance, SocialAgentInput, StudentProfile } from "@/baml/baml_client";
import { MultipleChoiceAnswer, OpenAnswer, QuestionAnswer, QuestionGradeLabel, QuestionType, SenderType, TrueFalseAnswer } from "@/helpers/types";
import { Profile } from "@/db/entities/Profile";
import { Question } from "@/db/entities/Question";

// Helper functions
function convertChatHistoryToBaml(chatHistory: Message[]): ChatMessage[] {
    return chatHistory.map(msg => ({
        role: msg.senderType === SenderType.STUDENT ? ChatRole.Student : ChatRole.Tutor,
        content: msg.content,
    }));
}

function convertQuestionTypeToBaml(type: QuestionType): QuestionTypeBaml {
    switch (type) {
        case QuestionType.TRUE_FALSE:
            return QuestionTypeBaml.True_false;
        case QuestionType.MULTIPLE_CHOICE:
            return QuestionTypeBaml.Multiple_choice;
        case QuestionType.SHORT_ANSWER:
            return QuestionTypeBaml.Short_answer;
        case QuestionType.OPEN_ENDED:
            return QuestionTypeBaml.Open_ended;
        default:
            throw new Error("Invalid question type");
    }
}


function convertProfileToStudentProfile(profile: Profile): StudentProfile {
    return {
        global_level: profile.globalLevel,
        confidence: profile.confidence,
        topic_levels: profile.topicLevels,
        strengths: Array.isArray(profile.strengths) ? profile.strengths : [],
        difficulties: Array.isArray(profile.difficulties) ? profile.difficulties : [],
        preferences: {
            style: profile.preferedStyle,
            detail: profile.preferedDetail,
            tone: profile.preferedTone,
        },
        summary: profile.summary,
    };
}





// Agent-specific functions can be added here
export function convertOrchestratorAgentToBaml(chatHistory: Message[]): ChatMessage[] {
    const chat = convertChatHistoryToBaml(chatHistory);
    return chat;
}

export function convertPreviewAgentToBaml(chatHistory: Message[]): ChatMessage[] {
    return convertChatHistoryToBaml(chatHistory);
}

export function convertSocialAgentToBaml(chatHistory: Message[], profile: Profile): SocialAgentInput {
    return {
        chatHistory: convertChatHistoryToBaml(chatHistory),
        student_profile: convertProfileToStudentProfile(profile),
    };
}

export function convertQuestionSelectorAgentToBaml(chatHistory: Message[], existingQuestionsForTopics: string[]): {
    chatHistory: ChatMessage[];
    existingQuestionsForTopics: string[];
} {
    return {
        chatHistory: convertChatHistoryToBaml(chatHistory),
        existingQuestionsForTopics: existingQuestionsForTopics,
    };
}


export function convertExplanationAgentToBaml(
    profile: Profile,
    question: string,
    contextChunks: string[],
    chatHistory: Message[],
    relevantMemories: string[],
    relevantEpisodes: string[],
): ExplanationAgentInput {
    const chat = convertChatHistoryToBaml(chatHistory);
    return {
        chatHistory: chat,
        question: question,
        student_profile: convertProfileToStudentProfile(profile),
        context_chunks: contextChunks,
        relevant_memories: relevantMemories,
        relevant_episodes: relevantEpisodes,
    }
}

export function convertProfilingAgentToBaml(
    profile: Profile,
    chatHistory: Message[],
    recentQuestionPerformance: RecentQuestionPerformance[] = [],
): ProfileAgentInput {
    return {
        last_profile_review: convertProfileToStudentProfile(profile),
        current_proficiency_level: profile.globalLevel,
        chatHistory: convertChatHistoryToBaml(chatHistory),
        recent_question_performance: recentQuestionPerformance,
    };
}

function convertQuestionGradeToBaml(gradeLabel: QuestionGradeLabel): GradeLabelBaml {
    switch (gradeLabel) {
        case QuestionGradeLabel.CORRECT:
            return GradeLabelBaml.Correct;
        case QuestionGradeLabel.PARTIAL:
            return GradeLabelBaml.Partial;
        case QuestionGradeLabel.INCORRECT:
            return GradeLabelBaml.Incorrect;
        default:
            throw new Error("Invalid question grade");
    }
}

export function convertRecentQuestionPerformanceToBaml(input: {
    question: string;
    topic: string;
    type: QuestionType;
    grade: QuestionGradeLabel;
}): RecentQuestionPerformance {
    return {
        question: input.question,
        topic: input.topic,
        type: convertQuestionTypeToBaml(input.type),
        grade: convertQuestionGradeToBaml(input.grade),
    };
}

export function convertQuestionAgentToBaml(question: Question, profile: Profile): QuestionPayload {
    const payload: QuestionPayload = {
        question: question.content,
        topic: question.topic,
        type: convertQuestionTypeToBaml(question.type),
        student_profile: convertProfileToStudentProfile(profile),
        options: null,
    };

    if (question.type === QuestionType.MULTIPLE_CHOICE) {
        const answer = question.answer as MultipleChoiceAnswer;
        if (answer.options?.length) {
            payload.options = answer.options.map(opt => ({ id: opt.id, text: opt.text }));
        }
    }

    return payload;
}


export function convertQuestionAnalyzerToBaml(question: {
        topic: string;
        type: QuestionType;
        content: string;
        answer: QuestionAnswer;
        source: string;
    }): QuestionData {
    const payload: QuestionData = {
        question: question.content,
        topic: question.topic,
        type: convertQuestionTypeToBaml(question.type),
    };

    if (question.type === QuestionType.TRUE_FALSE) {
        const answer = question.answer as TrueFalseAnswer;
        payload.true_false_payload = {
            correct_option: answer.correctOption
        };
    } else if (question.type === QuestionType.MULTIPLE_CHOICE) {
        const answer = question.answer as MultipleChoiceAnswer;
        payload.multiple_choice_payload = {
            options: answer.options.map(opt => ({ id: opt.id, text: opt.text })),
            correct_option_id: answer.correctOptionId
        };
    } else if (question.type === QuestionType.OPEN_ENDED || question.type === QuestionType.SHORT_ANSWER) {
        const answer = question.answer as OpenAnswer;
        payload.example_answer_payload = {
            example_of_correct_answer: answer.exampleOfCorrectAnswer
        };
    }

    return payload;
}


export function convertGraderAgentToBaml(question: Question, studentAnswer: string, profile: Profile): GradeRequest {
    const payload: GradeRequest = {
        question: question.content,
        topic: question.topic,
        type: convertQuestionTypeToBaml(question.type),
        student_profile: convertProfileToStudentProfile(profile),
        student_answer: studentAnswer
    }

    if (question.type === QuestionType.TRUE_FALSE) {
        const answer = question.answer as TrueFalseAnswer;
        payload.true_false_payload = {
            correct_option: answer.correctOption
        }
    } else if (question.type === QuestionType.MULTIPLE_CHOICE) {
        const answer = question.answer as MultipleChoiceAnswer;
        payload.multiple_choice_payload = {
            options: answer.options.map(opt => ({ id: opt.id, text: opt.text })),
            correct_option_id: answer.correctOptionId
        }
    } else if (question.type === QuestionType.OPEN_ENDED || question.type === QuestionType.SHORT_ANSWER) {
        const answer = question.answer as OpenAnswer;
        payload.example_answer_payload = {
            example_of_correct_answer: answer.exampleOfCorrectAnswer
        }
    }
    
    return payload;
}

export function convertHintAgentToBaml(question: Question, chatHistory: Message[], profile: Profile): HintAgentInput {
    const payload: HintAgentInput = {
        question: question.content,
        topic: question.topic,
        type: convertQuestionTypeToBaml(question.type),
        chatHistory: convertChatHistoryToBaml(chatHistory),
        student_profile: convertProfileToStudentProfile(profile),
    };

    if (question.type === QuestionType.TRUE_FALSE) {
        const answer = question.answer as TrueFalseAnswer;
        payload.true_false_payload = {
            correct_option: answer.correctOption
        };
    } else if (question.type === QuestionType.MULTIPLE_CHOICE) {
        const answer = question.answer as MultipleChoiceAnswer;
        payload.multiple_choice_payload = {
            options: answer.options.map(opt => ({ id: opt.id, text: opt.text })),
            correct_option_id: answer.correctOptionId
        };
    } else if (question.type === QuestionType.OPEN_ENDED || question.type === QuestionType.SHORT_ANSWER) {
        const answer = question.answer as OpenAnswer;
        payload.example_answer_payload = {
            example_of_correct_answer: answer.exampleOfCorrectAnswer
        };
    }

    return payload;
}
