import { Message } from "@/db/entities/Message";
import { OrchestratorAgentResult, RequestType } from "@/baml/baml_client";
import { AgentForwardingType } from "@/helpers/types";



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
