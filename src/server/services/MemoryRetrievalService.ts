import { AppDataSource } from "@/db";
import { MemoryEpisode } from "@/db/entities/MemoryEpisode";

const EPISODE_SEARCH_LIMIT = 20;
const PORTUGUESE_STOP_WORDS = new Set([
    "a", "ao", "aos", "as", "com", "da", "das", "de", "do", "dos", "e", "em",
    "esta", "este", "foi", "na", "nas", "no", "nos", "o", "os", "ou", "para",
    "por", "que", "se", "sem", "sobre", "um", "uma",
]);

type EpisodeCandidate = {
    episode: MemoryEpisode;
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
}

export default new MemoryRetrievalService();
