import { MemoryItemKind, MemoryItemState } from "@/helpers/types";
import MemoryVectorIndexService, {
    MemoryEpisodeVectorCandidate,
    MemoryItemVectorCandidate,
} from "./MemoryVectorIndexService";
import {
    MemoryEpisodePayload,
    MemoryItemPayload,
} from "./memoryVectorMapper";
import MemoryRetentionPolicy from "./MemoryRetentionPolicy";

const EPISODE_CANDIDATE_LIMIT = 12;
const MEMORY_ITEM_CANDIDATE_LIMIT = 16;

type RankedEpisodeCandidate = {
    payload: MemoryEpisodePayload;
    vectorScore: number;
    retentionScore: number;
    finalScore: number;
};

export type RankedMemoryItemCandidate = {
    payload: MemoryItemPayload;
    vectorScore: number;
    retentionScore: number;
    finalScore: number;
};

export type RetrievedMemoryMatch = {
    id: string;
    state: MemoryItemState;
    text: string;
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
        const matches = await this.getRelevantMemoryMatches(params);
        return matches.map((match) => match.text);
    }

    async getRelevantMemoryMatches(params: {
        userId: string;
        query: string;
        limit?: number;
    }): Promise<RetrievedMemoryMatch[]> {
        const { userId, query, limit = 4 } = params;

        const candidates = await MemoryVectorIndexService.searchMemoryItems({
            userId,
            query,
            candidateLimit: MEMORY_ITEM_CANDIDATE_LIMIT,
        });

        const rankedMemories = this.rankMemoryItemCandidates(candidates, limit);

        this.logMemoryCandidates(query, rankedMemories);

        return rankedMemories.map(({ payload }) => ({
            id: payload.id,
            state: payload.state,
            text: this.formatMemoryItem(payload),
        }));
    }

    rankMemoryItemCandidates(
        candidates: MemoryItemVectorCandidate[],
        limit = 4,
    ): RankedMemoryItemCandidate[] {
        return candidates
            .map((candidate) => this.rankMemoryItemCandidate(candidate))
            .sort((left, right) => {
                if (right.finalScore !== left.finalScore) {
                    return right.finalScore - left.finalScore;
                }

                return left.payload.id.localeCompare(right.payload.id);
            })
            .slice(0, limit);
    }

    private rankEpisodeCandidate(
        candidate: MemoryEpisodeVectorCandidate,
        chatId: string,
    ): RankedEpisodeCandidate {
        const { payload, vectorScore } = candidate;
        const retentionScore = this.getEpisodeRetentionScore(payload);

        let score = vectorScore;
        score += payload.chat_id === chatId ? 0.08 : 0;
        score += Math.min(payload.importance, 100) / 700;
        score += Math.min(payload.confidence, 100) / 900;
        score += retentionScore * 0.18;

        return {
            payload,
            vectorScore,
            retentionScore,
            finalScore: score,
        };
    }

    private rankMemoryItemCandidate(
        candidate: MemoryItemVectorCandidate,
    ): RankedMemoryItemCandidate {
        const { payload, vectorScore } = candidate;
        const retentionScore = this.getMemoryItemRetentionScore(payload);

        let score = vectorScore;
        score += Math.min(payload.salience, 100) / 900;
        score += Math.min(payload.confidence, 100) / 900;
        score += retentionScore * 0.24;
        score += this.getKindScoreBoost(payload.kind);
        score += this.getStateAdjustment(payload.state);

        return {
            payload,
            vectorScore,
            retentionScore,
            finalScore: score,
        };
    }

    private getEpisodeRetentionScore(payload: MemoryEpisodePayload): number {
        const effectiveHalfLifeDays = this.getEpisodeBaseHalfLifeDays(payload)
            * this.getEpisodeStabilityMultiplier(payload);

        return this.getRetentionScore(payload.created_at, effectiveHalfLifeDays);
    }

    private getMemoryItemRetentionScore(payload: MemoryItemPayload): number {
        return MemoryRetentionPolicy.getRetentionScore({
            confidence: payload.confidence,
            kind: payload.kind,
            lastSeenAt: new Date(payload.last_seen_at),
            reinforcementCount: payload.reinforcement_count,
            salience: payload.salience,
        });
    }

    private getRetentionScore(value: string, effectiveHalfLifeDays: number): number {
        const ageDays = this.getAgeInDays(value);
        if (ageDays === null) {
            return 0;
        }

        if (ageDays <= 0) {
            return 1;
        }

        const clampedHalfLifeDays = Math.max(1, effectiveHalfLifeDays);
        return Math.exp(-ageDays / clampedHalfLifeDays);
    }

    private getAgeInDays(value: string): number | null {
        const timestamp = Date.parse(value);
        if (Number.isNaN(timestamp)) {
            return null;
        }

        return (Date.now() - timestamp) / (1000 * 60 * 60 * 24);
    }

    private getEpisodeBaseHalfLifeDays(payload: MemoryEpisodePayload): number {
        if (payload.importance >= 80 || payload.confidence >= 85) {
            return 30;
        }

        if (payload.importance >= 60 || payload.confidence >= 70) {
            return 21;
        }

        return 14;
    }

    private getEpisodeStabilityMultiplier(payload: MemoryEpisodePayload): number {
        return 1
            + Math.min(payload.importance, 100) / 200
            + Math.min(payload.confidence, 100) / 300;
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

    private getStateAdjustment(state: MemoryItemState): number {
        switch (state) {
            case MemoryItemState.ACTIVE:
                return 0.03;
            case MemoryItemState.WEAK:
                return -0.05;
            case MemoryItemState.ARCHIVED:
                return -1;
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
                `Episode ${index + 1}: vector=${candidate.vectorScore.toFixed(4)} retention=${candidate.retentionScore.toFixed(4)} final=${candidate.finalScore.toFixed(4)} theme="${candidate.payload.theme_label}"`,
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
                `Memory ${index + 1}: vector=${candidate.vectorScore.toFixed(4)} retention=${candidate.retentionScore.toFixed(4)} final=${candidate.finalScore.toFixed(4)} kind=${candidate.payload.kind} preview="${preview}"`,
            );
        });
    }
}

export default new MemoryRetrievalService();
