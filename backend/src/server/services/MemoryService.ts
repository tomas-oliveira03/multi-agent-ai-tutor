import { AppDataSource } from "@/db";
import { Message } from "@/db/entities/Message";
import { MemoryAgentName } from "@/helpers/types";


const DEFAULT_HISTORY_LIMITS: Record<MemoryAgentName, number> = {
    [MemoryAgentName.EXPLANATION]: 8,
    [MemoryAgentName.ORCHESTRATOR]: 10,
    [MemoryAgentName.SOCIAL]: 5,
    [MemoryAgentName.HINT]: 5,
    [MemoryAgentName.PROFILING]: 10,
};

class MemoryService {
    async getRecentMessages(chatId: string, limit: number): Promise<Message[]> {
        return (await AppDataSource.getRepository(Message).find({
            where: { chatId },
            order: { createdAt: "DESC", id: "DESC" },
            take: limit,
        })).sort((left, right) => {
            const timeDelta = left.createdAt.getTime() - right.createdAt.getTime();
            if (timeDelta !== 0) {
                return timeDelta;
            }

            return left.id.localeCompare(right.id);
        });
    }

    async getRecentMessagesForAgent(chatId: string, agent: MemoryAgentName): Promise<Message[]> {
        return this.getRecentMessages(chatId, DEFAULT_HISTORY_LIMITS[agent]);
    }
}

export default new MemoryService();
