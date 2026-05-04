import { MemoryEpisode } from "@/db/entities/MemoryEpisode";
import { MemoryItem } from "@/db/entities/MemoryItem";
import { MemoryItemKind, MemoryItemState } from "@/helpers/types";
import { QdrantPoint } from "@/lib/qdrant";
import { createHash } from "crypto";

export const MEMORY_VECTOR_ENTITY_EPISODE = "episode";
export const MEMORY_VECTOR_ENTITY_ITEM = "memory_item";

export type MemoryVectorEntityType =
    | typeof MEMORY_VECTOR_ENTITY_EPISODE
    | typeof MEMORY_VECTOR_ENTITY_ITEM;

export type MemoryEpisodePayload = Record<string, unknown> & {
    entity_type: typeof MEMORY_VECTOR_ENTITY_EPISODE;
    id: string;
    user_id: string;
    chat_id: string;
    theme_key: string;
    theme_label: string;
    summary_short: string;
    summary_long: string | null;
    importance: number;
    confidence: number;
    source_message_count: number;
    created_at: string;
    content_text: string;
};

export type MemoryItemPayload = Record<string, unknown> & {
    entity_type: typeof MEMORY_VECTOR_ENTITY_ITEM;
    id: string;
    user_id: string;
    source_episode_id: string;
    kind: MemoryItemKind;
    state: MemoryItemState;
    theme_key: string;
    content: string;
    dedupe_key: string;
    confidence: number;
    salience: number;
    reinforcement_count: number;
    first_seen_at: string;
    last_seen_at: string;
    last_retrieved_at: string | null;
    retrieval_count: number;
    last_reviewed_at: string | null;
    forget_reason: string | null;
    archived_at: string | null;
    content_text: string;
};

export function buildEpisodeEmbeddingText(episode: MemoryEpisode): string {
    return [
        `Tema: ${episode.themeLabel}`,
        `Chave: ${episode.themeKey}`,
        `Resumo curto: ${episode.summaryShort}`,
        episode.summaryLong ? `Resumo longo: ${episode.summaryLong}` : null,
    ]
        .filter((value): value is string => Boolean(value))
        .join("\n");
}

export function buildMemoryItemEmbeddingText(memoryItem: MemoryItem): string {
    return [
        `Tipo: ${getKindLabel(memoryItem.kind)}`,
        `Tema: ${memoryItem.themeKey}`,
        `Conteudo: ${memoryItem.content}`,
    ].join("\n");
}

export function toEpisodePayload(episode: MemoryEpisode): MemoryEpisodePayload {
    return {
        entity_type: MEMORY_VECTOR_ENTITY_EPISODE,
        id: episode.id,
        user_id: episode.userId,
        chat_id: episode.chatId,
        theme_key: episode.themeKey,
        theme_label: episode.themeLabel,
        summary_short: episode.summaryShort,
        summary_long: episode.summaryLong,
        importance: episode.importance,
        confidence: episode.confidence,
        source_message_count: episode.sourceMessageCount,
        created_at: episode.createdAt.toISOString(),
        content_text: buildEpisodeEmbeddingText(episode),
    };
}

export function toMemoryItemPayload(memoryItem: MemoryItem): MemoryItemPayload {
    return {
        entity_type: MEMORY_VECTOR_ENTITY_ITEM,
        id: memoryItem.id,
        user_id: memoryItem.userId,
        source_episode_id: memoryItem.sourceEpisodeId,
        kind: memoryItem.kind,
        state: memoryItem.state,
        theme_key: memoryItem.themeKey,
        content: memoryItem.content,
        dedupe_key: memoryItem.dedupeKey,
        confidence: memoryItem.confidence,
        salience: memoryItem.salience,
        reinforcement_count: memoryItem.reinforcementCount,
        first_seen_at: memoryItem.firstSeenAt.toISOString(),
        last_seen_at: memoryItem.lastSeenAt.toISOString(),
        last_retrieved_at: memoryItem.lastRetrievedAt?.toISOString() ?? null,
        retrieval_count: memoryItem.retrievalCount,
        last_reviewed_at: memoryItem.lastReviewedAt?.toISOString() ?? null,
        forget_reason: memoryItem.forgetReason ?? null,
        archived_at: memoryItem.archivedAt?.toISOString() ?? null,
        content_text: buildMemoryItemEmbeddingText(memoryItem),
    };
}

export function toEpisodePoint(
    episode: MemoryEpisode,
    vector: number[],
): QdrantPoint {
    return {
        id: buildDeterministicPointId(MEMORY_VECTOR_ENTITY_EPISODE, episode.id),
        vector,
        payload: toEpisodePayload(episode),
    };
}

export function toMemoryItemPoint(
    memoryItem: MemoryItem,
    vector: number[],
): QdrantPoint {
    return {
        id: buildDeterministicPointId(MEMORY_VECTOR_ENTITY_ITEM, memoryItem.id),
        vector,
        payload: toMemoryItemPayload(memoryItem),
    };
}

function buildDeterministicPointId(
    entityType: MemoryVectorEntityType,
    id: string,
): string {
    const hash = createHash("sha1").update(`${entityType}:${id}`).digest("hex");
    const chars = hash.slice(0, 32).split("");

    chars[12] = "5";
    chars[16] = ["8", "9", "a", "b"][parseInt(chars[16]!, 16) % 4]!;

    return [
        chars.slice(0, 8).join(""),
        chars.slice(8, 12).join(""),
        chars.slice(12, 16).join(""),
        chars.slice(16, 20).join(""),
        chars.slice(20, 32).join(""),
    ].join("-");
}

function getKindLabel(kind: MemoryItemKind): string {
    switch (kind) {
        case MemoryItemKind.PREFERENCE:
            return "Preferencia";
        case MemoryItemKind.GOAL:
            return "Objetivo";
        case MemoryItemKind.MISCONCEPTION:
            return "Possivel ideia incorreta";
        case MemoryItemKind.STRENGTH:
            return "Ponto forte";
        case MemoryItemKind.DIFFICULTY:
            return "Dificuldade";
        case MemoryItemKind.TOPIC_INTEREST:
            return "Tema de interesse";
        case MemoryItemKind.CONVERSATION_CALLBACK:
            return "Assunto a retomar";
    }
}
