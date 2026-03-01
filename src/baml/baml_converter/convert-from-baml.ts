import { Message } from "@/db/entities/Message";
import { OrchestratorAgentResult, RequestType } from "@/baml/baml_client";
import { AgentForwardingType } from "@/helpers/types";
import type { StudentProfile } from "@/baml/baml_client";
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
export function convertOrchestratorAgentFromBaml(requestType: OrchestratorAgentResult): AgentForwardingType {
    const typeMapping: Record<RequestType, AgentForwardingType> = {
        [RequestType.Explanation]: AgentForwardingType.EXPLANATION,
        [RequestType.Exercise]:    AgentForwardingType.EXERCISE,
        [RequestType.Correction]:  AgentForwardingType.CORRECTION,
        [RequestType.Rephrasing]:  AgentForwardingType.REPHRASING,
        [RequestType.Other]:       AgentForwardingType.OTHER,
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
