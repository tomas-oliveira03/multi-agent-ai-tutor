import { GradeLabel as BamlGradeLabel, OrchestratorAgentResult, RequestType, BloomLevel as BamlBloomLevel, RequestedItemsStatus as BamlRequestedItemsStatus, QuestionType as BamlQuestionType } from "@/baml/baml_client";
import { ActionType, BloomLevel, Detail, QuestionGradeLabel, QuestionSelectorResult, QuestionType, RequestedItemsStatus, Style, Tone } from "@/helpers/types";
import type { GradeAgentResult, QuestionAnalyzerResult, QuestionSelectorAgentResult as BamlQuestionSelectorAgentResult, StudentProfile } from "@/baml/baml_client";



// Agent-specific functions can be added here
export function convertOrchestratorAgentFromBaml(requestType: OrchestratorAgentResult): ActionType {
    const typeMapping: Record<RequestType, ActionType> = {
        [RequestType.Explanation]: ActionType.EXPLANATION,
        [RequestType.Exercise]:    ActionType.EXERCISE,
        [RequestType.Correction]:  ActionType.CORRECTION,
        [RequestType.Hint]:        ActionType.HINT,
        [RequestType.Rephrasing]:  ActionType.REPHRASING,
        [RequestType.Social]:      ActionType.SOCIAL,
        [RequestType.OutOfScope]: ActionType.OUT_OF_SCOPE,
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
    const gradeMap: Record<BamlGradeLabel, QuestionGradeLabel> = {
        [BamlGradeLabel.Correct]: QuestionGradeLabel.CORRECT,
        [BamlGradeLabel.Partial]: QuestionGradeLabel.PARTIAL,
        [BamlGradeLabel.Incorrect]: QuestionGradeLabel.INCORRECT,
    };

    return {
        grade: gradeMap[bamlResponse.grade],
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

export function convertQuestionSelectorAgentFromBaml(bamlResponse: BamlQuestionSelectorAgentResult): QuestionSelectorResult {
    const requestedItemsStatusMap: Record<BamlRequestedItemsStatus, RequestedItemsStatus> = {
        [BamlRequestedItemsStatus.Matched]: RequestedItemsStatus.MATCHED,
        [BamlRequestedItemsStatus.Any]: RequestedItemsStatus.ANY,
        [BamlRequestedItemsStatus.NotSupported]: RequestedItemsStatus.NOT_SUPPORTED,
    };

    const questionTypeMap: Record<BamlQuestionType, QuestionType> = {
        [BamlQuestionType.True_false]: QuestionType.TRUE_FALSE,
        [BamlQuestionType.Multiple_choice]: QuestionType.MULTIPLE_CHOICE,
        [BamlQuestionType.Short_answer]: QuestionType.SHORT_ANSWER,
        [BamlQuestionType.Open_ended]: QuestionType.OPEN_ENDED,
    };

    return {
        topicStatus: requestedItemsStatusMap[bamlResponse.topic_status],
        topics: bamlResponse.topics ?? null,
        typeStatus: requestedItemsStatusMap[bamlResponse.type_status],
        types: bamlResponse.types?.map(type => questionTypeMap[type]) ?? null,
    };
}
