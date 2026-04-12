import { MemoryItemKind } from "@/helpers/types";
import MemoryVectorIndexService, {
    MemoryEpisodeVectorCandidate,
    MemoryItemVectorCandidate,
} from "./MemoryVectorIndexService";
import {
    MemoryEpisodePayload,
    MemoryItemPayload,
} from "./memoryVectorMapper";

const EPISODE_CANDIDATE_LIMIT = 12;
const MEMORY_ITEM_CANDIDATE_LIMIT = 16;

type RankedEpisodeCandidate = {
    payload: MemoryEpisodePayload;
    vectorScore: number;
    finalScore: number;
};

type RankedMemoryItemCandidate = {
    payload: MemoryItemPayload;
    vectorScore: number;
    finalScore: number;
};

class MemoryRetrievalService {
    async getRelevantEpisodes(params: {
        userId: string;
        chatId: string;
        query: string;
        limit?: number;
    }): Promise<string[]> {
        const { userId, chatId, query, limit = 2 } = params;

        const candidates = await MemoryVectorIndexService.searchEpisodes({
            userId,
            query,
            candidateLimit: EPISODE_CANDIDATE_LIMIT,
        });

        const rankedEpisodes = candidates
            .map((candidate) => this.rankEpisodeCandidate(candidate, chatId))
            .sort((left, right) => right.finalScore - left.finalScore)
            .slice(0, limit);

        this.logEpisodeCandidates(query, rankedEpisodes);

        return rankedEpisodes.map(({ payload }) => this.formatEpisode(payload));
    }

    async getRelevantMemories(params: {
        userId: string;
        query: string;
        limit?: number;
    }): Promise<string[]> {
        const { userId, query, limit = 4 } = params;

        const candidates = await MemoryVectorIndexService.searchMemoryItems({
            userId,
            query,
            candidateLimit: MEMORY_ITEM_CANDIDATE_LIMIT,
        });

        const rankedMemories = candidates
            .map((candidate) => this.rankMemoryItemCandidate(candidate))
            .sort((left, right) => right.finalScore - left.finalScore)
            .slice(0, limit);

        this.logMemoryCandidates(query, rankedMemories);

        return rankedMemories.map(({ payload }) => this.formatMemoryItem(payload));
    }

    private rankEpisodeCandidate(
        candidate: MemoryEpisodeVectorCandidate,
        chatId: string,
    ): RankedEpisodeCandidate {
        const { payload, vectorScore } = candidate;

        let score = vectorScore;
        score += payload.chat_id === chatId ? 0.08 : 0;
        score += Math.min(payload.importance, 100) / 600;
        score += Math.min(payload.confidence, 100) / 800;
        score += this.getDateRecencyBoost(payload.created_at, 45, 0.06);

        return {
            payload,
            vectorScore,
            finalScore: score,
        };
    }

    private rankMemoryItemCandidate(
        candidate: MemoryItemVectorCandidate,
    ): RankedMemoryItemCandidate {
        const { payload, vectorScore } = candidate;

        let score = vectorScore;
        score += Math.min(payload.salience, 100) / 700;
        score += Math.min(payload.confidence, 100) / 800;
        score += Math.min(payload.reinforcement_count, 10) / 40;
        score += this.getDateRecencyBoost(payload.last_seen_at, 60, 0.08);
        score += this.getKindScoreBoost(payload.kind);

        return {
            payload,
            vectorScore,
            finalScore: score,
        };
    }

    private getDateRecencyBoost(
        value: string,
        windowDays: number,
        maxBoost: number,
    ): number {
        const timestamp = Date.parse(value);
        if (Number.isNaN(timestamp)) {
            return 0;
        }

        const ageMs = Date.now() - timestamp;
        if (ageMs <= 0) {
            return maxBoost;
        }

        const ageDays = ageMs / (1000 * 60 * 60 * 24);
        if (ageDays >= windowDays) {
            return 0;
        }

        return maxBoost * (1 - ageDays / windowDays);
    }

    private formatEpisode(episode: MemoryEpisodePayload): string {
        const confidenceLabel = episode.confidence < 60 ? "Confiança moderada" : "Confiança alta";
        return `Tema: ${episode.theme_label}. ${confidenceLabel}. Resumo: ${episode.summary_short}`;
    }

    private formatMemoryItem(memoryItem: MemoryItemPayload): string {
        const kindLabel = this.getKindLabel(memoryItem.kind);
        const confidenceLabel = memoryItem.confidence < 60 ? "Confiança moderada" : "Confiança alta";
        return `${kindLabel}: ${memoryItem.content}. ${confidenceLabel}.`;
    }

    private getKindScoreBoost(kind: MemoryItemKind): number {
        switch (kind) {
            case MemoryItemKind.MISCONCEPTION:
                return 0.08;
            case MemoryItemKind.DIFFICULTY:
                return 0.06;
            case MemoryItemKind.CONVERSATION_CALLBACK:
                return 0.05;
            case MemoryItemKind.GOAL:
                return 0.03;
            case MemoryItemKind.TOPIC_INTEREST:
                return 0.02;
            default:
                return 0;
        }
    }

    private getKindLabel(kind: MemoryItemKind): string {
        switch (kind) {
            case MemoryItemKind.PREFERENCE:
                return "Preferência do aluno";
            case MemoryItemKind.GOAL:
                return "Objetivo do aluno";
            case MemoryItemKind.MISCONCEPTION:
                return "Possível ideia incorreta recorrente";
            case MemoryItemKind.STRENGTH:
                return "Ponto forte recorrente";
            case MemoryItemKind.DIFFICULTY:
                return "Dificuldade recorrente";
            case MemoryItemKind.TOPIC_INTEREST:
                return "Tema recorrente de interesse";
            case MemoryItemKind.CONVERSATION_CALLBACK:
                return "Assunto a retomar";
        }
    }

    private logEpisodeCandidates(query: string, candidates: RankedEpisodeCandidate[]): void {
        console.log(
            `Episode retrieval for "${query}" returned ${candidates.length} candidates.`,
        );
        candidates.forEach((candidate, index) => {
            console.log(
                `Episode ${index + 1}: vector=${candidate.vectorScore.toFixed(4)} final=${candidate.finalScore.toFixed(4)} theme="${candidate.payload.theme_label}"`,
            );
        });
    }

    private logMemoryCandidates(query: string, candidates: RankedMemoryItemCandidate[]): void {
        console.log(
            `Memory item retrieval for "${query}" returned ${candidates.length} candidates.`,
        );
        candidates.forEach((candidate, index) => {
            const preview = candidate.payload.content.slice(0, 120).replace(/\s+/g, " ");
            console.log(
                `Memory ${index + 1}: vector=${candidate.vectorScore.toFixed(4)} final=${candidate.finalScore.toFixed(4)} kind=${candidate.payload.kind} preview="${preview}"`,
            );
        });
    }
}

export default new MemoryRetrievalService();
