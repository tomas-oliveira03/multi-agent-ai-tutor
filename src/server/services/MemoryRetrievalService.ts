import { AppDataSource } from "@/db";
import { MemoryEpisode } from "@/db/entities/MemoryEpisode";
import { MemoryItem } from "@/db/entities/MemoryItem";
import { MemoryItemKind } from "@/helpers/types";
import { IsNull } from "typeorm";

const EPISODE_SEARCH_LIMIT = 20;
const MEMORY_ITEM_SEARCH_LIMIT = 30;
const PORTUGUESE_STOP_WORDS = new Set([
    "a", "ao", "aos", "as", "com", "da", "das", "de", "do", "dos", "e", "em",
    "esta", "este", "foi", "na", "nas", "no", "nos", "o", "os", "ou", "para",
    "por", "que", "se", "sem", "sobre", "um", "uma",
]);

type EpisodeCandidate = {
    episode: MemoryEpisode;
    score: number;
};

type MemoryItemCandidate = {
    memoryItem: MemoryItem;
    score: number;
};

class MemoryRetrievalService {
    async getRelevantEpisodes(params: {
        userId: string;
        chatId: string;
        query: string;
        limit?: number;
    }): Promise<string[]> {
        const { userId, chatId, query, limit = 2 } = params;
        const episodeRepository = AppDataSource.getRepository(MemoryEpisode);
        const episodes = await episodeRepository.find({
            where: { userId },
            order: { createdAt: "DESC", id: "DESC" },
            take: EPISODE_SEARCH_LIMIT,
        });

        const rankedEpisodes = episodes
            .map((episode, index) => ({
                episode,
                score: this.scoreEpisode(episode, query, chatId, index),
            }))
            .filter((candidate) => candidate.score > 0)
            .sort((left, right) => right.score - left.score)
            .slice(0, limit);

        return rankedEpisodes.map(({ episode }) => this.formatEpisode(episode));
    }

    async getRelevantMemories(params: {
        userId: string;
        query: string;
        limit?: number;
    }): Promise<string[]> {
        const { userId, query, limit = 4 } = params;
        const memoryItemRepository = AppDataSource.getRepository(MemoryItem);
        const memoryItems = await memoryItemRepository.find({
            where: {
                userId,
                archivedAt: IsNull(),
            },
            order: { lastSeenAt: "DESC", id: "DESC" },
            take: MEMORY_ITEM_SEARCH_LIMIT,
        });

        const rankedMemories = memoryItems
            .map((memoryItem, index) => ({
                memoryItem,
                score: this.scoreMemoryItem(memoryItem, query, index),
            }))
            .filter((candidate) => candidate.score > 0)
            .sort((left, right) => right.score - left.score)
            .slice(0, limit);

        return rankedMemories.map(({ memoryItem }) => this.formatMemoryItem(memoryItem));
    }

    private scoreEpisode(episode: MemoryEpisode, query: string, chatId: string, recencyIndex: number): number {
        const queryTokens = this.tokenize(query);
        if (queryTokens.size === 0) {
            return 0;
        }

        const themeTokens = this.tokenize(`${episode.themeKey} ${episode.themeLabel}`);
        const summaryTokens = this.tokenize(`${episode.summaryShort} ${episode.summaryLong ?? ""}`);

        let score = this.overlapScore(queryTokens, themeTokens) * 4;
        score += this.overlapScore(queryTokens, summaryTokens) * 2;
        score += episode.chatId === chatId ? 0.5 : 0;
        score += Math.max(0, 0.4 - recencyIndex * 0.05);
        score += Math.min(episode.importance, 100) / 250;
        score += Math.min(episode.confidence, 100) / 300;

        return score;
    }

    private scoreMemoryItem(memoryItem: MemoryItem, query: string, recencyIndex: number): number {
        const queryTokens = this.tokenize(query);
        if (queryTokens.size === 0) {
            return 0;
        }

        const themeTokens = this.tokenize(memoryItem.themeKey);
        const contentTokens = this.tokenize(memoryItem.content);
        const themeOverlap = this.overlapScore(queryTokens, themeTokens);
        const contentOverlap = this.overlapScore(queryTokens, contentTokens);
        const lexicalOverlap = themeOverlap + contentOverlap;

        if (lexicalOverlap === 0) {
            return 0;
        }

        let score = themeOverlap * 3.5;
        score += contentOverlap * 3;
        score += Math.min(memoryItem.salience, 100) / 220;
        score += Math.min(memoryItem.confidence, 100) / 260;
        score += Math.min(memoryItem.reinforcementCount, 10) / 12;
        score += Math.max(0, 0.35 - recencyIndex * 0.04);
        score += this.getKindScoreBoost(memoryItem.kind);

        return score;
    }

    private tokenize(value: string): Set<string> {
        return new Set(
            value
                .normalize("NFD")
                .replace(/[\u0300-\u036f]/g, "")
                .toLowerCase()
                .split(/[^a-z0-9]+/)
                .filter((token) => token.length > 2 && !PORTUGUESE_STOP_WORDS.has(token)),
        );
    }

    private overlapScore(left: Set<string>, right: Set<string>): number {
        if (left.size === 0 || right.size === 0) {
            return 0;
        }

        let overlap = 0;
        for (const token of left) {
            if (right.has(token)) {
                overlap += 1;
            }
        }

        return overlap / left.size;
    }

    private formatEpisode(episode: MemoryEpisode): string {
        const confidenceLabel = episode.confidence < 60 ? "Confiança moderada" : "Confiança alta";
        return `Tema: ${episode.themeLabel}. ${confidenceLabel}. Resumo: ${episode.summaryShort}`;
    }

    private getKindScoreBoost(kind: MemoryItemKind): number {
        switch (kind) {
            case MemoryItemKind.MISCONCEPTION:
                return 0.35;
            case MemoryItemKind.DIFFICULTY:
                return 0.3;
            case MemoryItemKind.CONVERSATION_CALLBACK:
                return 0.25;
            case MemoryItemKind.GOAL:
                return 0.15;
            case MemoryItemKind.TOPIC_INTEREST:
                return 0.1;
            default:
                return 0;
        }
    }

    private formatMemoryItem(memoryItem: MemoryItem): string {
        const kindLabel = this.getKindLabel(memoryItem.kind);
        const confidenceLabel = memoryItem.confidence < 60 ? "Confiança moderada" : "Confiança alta";
        return `${kindLabel}: ${memoryItem.content}. ${confidenceLabel}.`;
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
}

export default new MemoryRetrievalService();
