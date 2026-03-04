import { Message } from "@/db/entities/Message";
import { OrchestratorAgentResult, RequestType, BloomLevel as BamlBloomLevel } from "@/baml/baml_client";
import { ActionType, BloomLevel } from "@/helpers/types";
import type { GradeAgentResult, QuestionAnalyzerResult, StudentProfile } from "@/baml/baml_client";
import { Detail, Style, Tone } from "@/helpers/types";
import type { Profile } from "@/db/entities/Profile";

function normalizeConfidenceForDb(confidence: number): number {
    if (!Number.isFinite(confidence)) {
        return 0;
    }
    const normalized = confidence <= 1 ? confidence * 100 : confidence;
    return Math.max(0, Math.min(100, Math.round(normalized)));
}



// Agent-specific functions can be added here
export function convertOrchestratorAgentFromBaml(requestType: OrchestratorAgentResult): ActionType {
    const typeMapping: Record<RequestType, ActionType> = {
        [RequestType.Explanation]: ActionType.EXPLANATION,
        [RequestType.Exercise]:    ActionType.EXERCISE,
        [RequestType.Correction]:  ActionType.CORRECTION,
        [RequestType.Rephrasing]:  ActionType.REPHRASING,
        [RequestType.Other]:       ActionType.OTHER,
    };
    return typeMapping[requestType.request_type];
}


export function convertProfilingAgentFromBaml(bamlResponse: StudentProfile) {
    const styleMap: Record<StudentProfile["preferences"]["style"], Style> = {
        direct: Style.DIRECT,
        socratic: Style.SOCRATIC,
    };

    const detailMap: Record<StudentProfile["preferences"]["detail"], Detail> = {
        short: Detail.SHORT,
        medium: Detail.MEDIUM,
        long: Detail.LONG,
    };

    const toneMap: Record<StudentProfile["preferences"]["tone"], Tone> = {
        encouraging: Tone.ENCOURAGING,
        neutral: Tone.NEUTRAL,
        formal: Tone.FORMAL,
    };

    return {
        globalLevel: bamlResponse.global_level,
        confidence: bamlResponse.confidence,
        topicLevels: bamlResponse.topic_levels,
        strengths: bamlResponse.strengths,
        difficulties: bamlResponse.difficulties,
        preferedStyle: styleMap[bamlResponse.preferences.style],
        preferedDetail: detailMap[bamlResponse.preferences.detail],
        preferedTone: toneMap[bamlResponse.preferences.tone],
        summary: bamlResponse.summary,
    };
}

export function convertGradeAgentFromBaml(bamlResponse: GradeAgentResult) {
    return {
        isCorrect: bamlResponse.is_correct,
        grade: bamlResponse.grade,
        studentAnswerInterpreted: bamlResponse.student_answer_interpreted,
        rationale: bamlResponse.rationale,
    }
}

export function convertQuestionAnalyzerFromBaml(bamlResponse: QuestionAnalyzerResult) {
    const bloomMap: Record<BamlBloomLevel, BloomLevel> = {
        [BamlBloomLevel.REMEMBER]:   BloomLevel.REMEMBER,
        [BamlBloomLevel.UNDERSTAND]: BloomLevel.UNDERSTAND,
        [BamlBloomLevel.APPLY]:      BloomLevel.APPLY,
        [BamlBloomLevel.ANALYZE]:    BloomLevel.ANALYZE,
        [BamlBloomLevel.EVALUATE]:   BloomLevel.EVALUATE,
        [BamlBloomLevel.CREATE]:     BloomLevel.CREATE,
    };

    return {
        bloomLevel: bloomMap[bamlResponse.predicted_bloom_level],
        difficultyLevel: bamlResponse.difficulty_level,
    };
}