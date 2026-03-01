import { Message } from "@/db/entities/Message";
import { ChatRole, QuestionType as QuestionTypeBaml } from "@/baml/baml_client";
import type { ChatMessage, ExplanationAgentInput, QuestionPayload } from "@/baml/baml_client";
import { MultipleChoiceAnswer, QuestionType, SenderType } from "@/helpers/types";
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


// Agent-specific functions can be added here
export function convertOrchestratorAgentToBaml(chatHistory: Message[]): ChatMessage[] {
    const chat = convertChatHistoryToBaml(chatHistory);
    return chat;
}


export function convertExplanationAgentToBaml(profile: Profile, question: string, contextChunks: string[], chatHistory: Message[]): ExplanationAgentInput {
    const chat = convertChatHistoryToBaml(chatHistory);
    return {
        chatHistory: chat,
        question: question,
        student_level: profile.globalLevel,
        context_chunks: contextChunks,
    }
}

export function convertQuestionAgentToBaml(question: Question): QuestionPayload {
    const payload: QuestionPayload = {
        question: question.content,
        topic: question.topic,
        type: convertQuestionTypeToBaml(question.type),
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