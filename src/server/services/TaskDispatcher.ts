import ExplanationAgent from "@/agents/ExplanationAgent";
import GraderAgent from "@/agents/GraderAgent";
import HintAgent from "@/agents/HintAgent";
import OrchestratorAgent from "@/agents/OrchestratorAgent";
import QuestionAgent from "@/agents/QuestionAgent";
import QuestionSelectorAgent from "@/agents/QuestionSelectorAgent";
import SocialAgent from "@/agents/SocialAgent";
import { AppDataSource } from "@/db";
import { Chat } from "@/db/entities/Chat";
import { ActionType, AgentForwardingType, RequestedItemsStatus } from "@/helpers/types";
import { sendProfiling } from "@/queues/tasks";


class TaskDispatcher {

    async dispatchOrchestratorTask(chatId: string, profileId: string): Promise<string> {

        try {

            const orchestratorAgentOutput = await OrchestratorAgent.handleRequest(chatId);
            const forwardingType = this.agentForwarder(orchestratorAgentOutput);

            switch (forwardingType) {
                case AgentForwardingType.EXPLANATION_AGENT:
                    const explanationAgentResponse = await ExplanationAgent.handleRequest(profileId, chatId);
                    return explanationAgentResponse;


                case AgentForwardingType.EXERCISE_AGENT:
                    const questionSelectorResult = await QuestionSelectorAgent.handleRequest(chatId);
                    console.log("QuestionSelectorAgent result:", questionSelectorResult);

                    if (questionSelectorResult.topicStatus === RequestedItemsStatus.NOT_SUPPORTED) {
                        return "De momento não tenho exercícios disponíveis sobre esse tópico. Posso explicar o tema ou oferecer exercícios de outros conteúdos pretendidos.";
                    }
                    if (questionSelectorResult.typeStatus === RequestedItemsStatus.NOT_SUPPORTED) {
                        return "Esse tipo de exercício não está disponível. Queres tentar outro formato?";
                    }

                    const exerciseAgentResponse = await QuestionAgent.handleRequest(chatId, profileId, questionSelectorResult.topics, questionSelectorResult.types);
                    return exerciseAgentResponse;


                case AgentForwardingType.GRADER_AGENT:
                    const graderAgentResponse = await GraderAgent.handleRequest(chatId);
                    if (graderAgentResponse === null) {
                        return "Ainda não há nenhuma resposta tua para corrigir! Responde primeiro a uma pergunta e depois posso corrigir a tua resposta.";
                    }

                    return graderAgentResponse;

                
                case AgentForwardingType.HINT_AGENT:
                    const hintAgentResponse = await HintAgent.handleRequest(chatId);
                    if (hintAgentResponse === null) {
                        return "Ainda não há nenhuma pergunta ativa para a qual possa dar uma dica! Responde primeiro a uma pergunta e depois posso ajudar-te com uma dica.";
                    }

                    return hintAgentResponse;

                
                case AgentForwardingType.SOCIAL_AGENT:
                    return SocialAgent.handleRequest(chatId);

                
                case AgentForwardingType.OUT_OF_SCOPE_FALLBACK:
                    return "Sou um tutor de História de Portugal (7.º–9.º ano) e só consigo ajudar com conteúdos dessa disciplina. Posso explicar, propor ou corrigir exercícios.";


                default:
                    return "Não percebi o teu pedido. Podes reformular ou dizer se queres uma explicação, um exercício, uma correção ou uma dica?";
            }

        } 
        catch (error) {
            console.error("Error in TaskDispatcher:", error);
            return "Desculpa, ocorreu um erro a processar o teu pedido. Por favor, tenta novamente.";
        }
    }


    async checkProfilingTaskTrigger(chatId: string, profileId: string): Promise<void> {
        try {
            const chat = await AppDataSource.getRepository(Chat).findOne({
                where: {
                    id: chatId
                }
            });
            if (!chat) {
                console.error("Chat not found for ID:", chatId);
                return;
            }

            const chatMessageCount = chat.messageCount
            if (chatMessageCount % 10 === 0 && chatMessageCount !== 0) {
                console.log(`Triggering profiling task for chat ${chatId} at message count ${chatMessageCount}`);
                await sendProfiling({
                    chatId,
                    profileId,
                });
            }

        } 
        catch (error) {
            console.error("Error in TaskDispatcher:", error);
        }
    }


    agentForwarder(requestType: ActionType): AgentForwardingType {
        switch (requestType) {
            case ActionType.EXPLANATION:
            case ActionType.REPHRASING:
                console.log("Forwarding to Explanation Agent");
                return AgentForwardingType.EXPLANATION_AGENT;
                

            case ActionType.EXERCISE:
                console.log("Forwarding to Exercise Agent");
                return AgentForwardingType.EXERCISE_AGENT;


            case ActionType.CORRECTION:
                console.log("Forwarding to Correction Agent");
                return AgentForwardingType.GRADER_AGENT;


            case ActionType.HINT:
                console.log("Forwarding to Hint Agent");
                return AgentForwardingType.HINT_AGENT;
            
            
            case ActionType.SOCIAL:
                console.log("Forwarding to Social Agent");
                return AgentForwardingType.SOCIAL_AGENT;

            
            case ActionType.OUT_OF_SCOPE:
                console.log("Forwarding to Out-of-Scope Fallback");
                return AgentForwardingType.OUT_OF_SCOPE_FALLBACK;
            

            default:
                console.log("Forwarding to Generic Agent");
                return AgentForwardingType.GENERIC_FALLBACK;
        }
    }

}

export default new TaskDispatcher();
