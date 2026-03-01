import { convertOrchestratorAgentToBaml } from "@/baml/baml_converter/convert-to-baml";
import { Message } from "@/db/entities/Message";
import { b } from "@/baml/baml_client";
import { AgentForwardingType } from "@/helpers/types";
import { convertOrchestratorAgentFromBaml } from "@/baml/baml_converter/convert-from-baml";
import { AppDataSource } from "@/db";

class OrchestratorAgent {

    async generate(chatHistory: Message[]): Promise<AgentForwardingType> {
        
        const bamlInput = convertOrchestratorAgentToBaml(chatHistory);

        const bamlResponse = await b.OrchestratorAgentRequest(bamlInput);

        const parsedResponse = convertOrchestratorAgentFromBaml(bamlResponse);

        return parsedResponse;
    }


    async handleRequest(chatId: string): Promise<AgentForwardingType> {
        const chatHistory = await AppDataSource.getRepository(Message).find({ 
            where: {
                chatId: chatId
            }, 
            order: {
                createdAt: "ASC" 
            },
            take: 5
        });

        const forwardingType = await this.generate(chatHistory);
        console.log("Forwarding to agent:", forwardingType);
        return forwardingType;
    }

}

export default new OrchestratorAgent();
