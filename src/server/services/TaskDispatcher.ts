import ExplanationAgent from "@/agents/ExplanationAgent";
import GraderAgent from "@/agents/GraderAgent";
import OrchestratorAgent from "@/agents/OrchestratorAgent";
import ProfilingAgent from "@/agents/ProfilingAgent";
import QuestionAgent from "@/agents/QuestionAgent";
import { ActionType, AgentForwardingType } from "@/helpers/types";


class TaskDispatcher {

    async dispatchOrchestratorTask(chatId: string, profileId: string): Promise<string> {

        const orchestratorAgentOutput = await OrchestratorAgent.handleRequest(chatId);
        const forwardingType = this.agentForwarder(orchestratorAgentOutput);

        switch (forwardingType) {
            case AgentForwardingType.EXPLANATION_AGENT:
                const explanationAgentResponse = await ExplanationAgent.handleRequest(profileId, chatId);
                return explanationAgentResponse;

            case AgentForwardingType.EXERCISE_AGENT:
                const exerciseAgentResponse = await QuestionAgent.handleRequest(chatId, profileId);
                return exerciseAgentResponse;

            case AgentForwardingType.GRADER_AGENT:
                const graderAgentResponse = await GraderAgent.handleRequest(chatId);
                return graderAgentResponse;

            default:
                // Implement Generic Fallback handling here
                return "Generic Fallback response placeholder";
        }
    }


    async dispatchProfilingTask(chatId: string, profileId: string): Promise<void> {
        await ProfilingAgent.handleRequest(profileId, chatId);
    }


    agentForwarder(requestType: ActionType): AgentForwardingType {
        switch (requestType) {
            case ActionType.EXPLANATION:
            case ActionType.REPHRASING:
                console.log("Forwarding to Explanation Agent");
                return AgentForwardingType.EXPLANATION_AGENT;
                
            case ActionType.EXERCISE:
                console.log("Forwarding to Exercise Agent");
                return AgentForwardingType.EXERCISE_AGENT
                ;
            case ActionType.CORRECTION:
                console.log("Forwarding to Correction Agent");
                return AgentForwardingType.GRADER_AGENT;

            default:
                console.log("Forwarding to Generic Agent");
                return AgentForwardingType.GENERIC_FALLBACK;
        }
    }

}

export default new TaskDispatcher();
