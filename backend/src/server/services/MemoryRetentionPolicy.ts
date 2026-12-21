import { MemoryItem } from "@/db/entities/MemoryItem";
import { MemoryItemKind, MemoryItemState } from "@/helpers/types";

export type MemoryItemReviewDecision = {
    healthScore: number;
    retentionScore: number;
    evidenceScore: number;
    usageScore: number;
    nextState: MemoryItemState;
    shouldArchive: boolean;
    reason: string | null;
};

type MemoryItemRetentionSnapshot = Pick<
    MemoryItem,
    | "archivedAt"
    | "confidence"
    | "kind"
    | "lastRetrievedAt"
    | "lastSeenAt"
    | "reinforcementCount"
    | "retrievalCount"
    | "salience"
    | "state"
>;

const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

class MemoryRetentionPolicy {
    evaluateMemoryItem(memoryItem: Omit<MemoryItemRetentionSnapshot, "state">): MemoryItemReviewDecision {
        if (memoryItem.archivedAt) {
            return {
                healthScore: 0,
                retentionScore: 0,
                evidenceScore: 0,
                usageScore: 0,
                nextState: MemoryItemState.ARCHIVED,
                shouldArchive: true,
                reason: "already_archived",
            };
        }

        const retentionScore = this.getRetentionScore(memoryItem);
        const evidenceScore = this.getEvidenceScore(memoryItem);
        const usageScore = this.getUsageScore(memoryItem);
        const healthScore = this.clamp01(
            retentionScore * 0.42
            + evidenceScore * 0.33
            + usageScore * 0.25,
        );

        if (healthScore < 0.2) {
            return {
                healthScore,
                retentionScore,
                evidenceScore,
                usageScore,
                nextState: MemoryItemState.ARCHIVED,
                shouldArchive: true,
                reason: this.buildReason(retentionScore, evidenceScore, usageScore),
            };
        }

        if (healthScore < 0.45) {
            return {
                healthScore,
                retentionScore,
                evidenceScore,
                usageScore,
                nextState: MemoryItemState.WEAK,
                shouldArchive: false,
                reason: this.buildReason(retentionScore, evidenceScore, usageScore),
            };
        }

        return {
            healthScore,
            retentionScore,
            evidenceScore,
            usageScore,
            nextState: MemoryItemState.ACTIVE,
            shouldArchive: false,
            reason: null,
        };
    }

    getNextReviewAt(
        memoryItem: MemoryItemRetentionSnapshot,
        params?: {
            decision?: MemoryItemReviewDecision;
            effectiveState?: MemoryItemState;
            reviewTime?: Date;
        },
    ): Date | null {
        const decision = params?.decision ?? this.evaluateMemoryItem(memoryItem);
        if (decision.shouldArchive || memoryItem.archivedAt) {
            return null;
        }

        const reviewTime = params?.reviewTime ?? new Date();
        const baseHalfLifeDays = this.getMemoryItemBaseHalfLifeDays(memoryItem.kind);
        const stabilityMultiplier = this.getMemoryItemStabilityMultiplier(memoryItem);
        const effectiveState = params?.effectiveState ?? decision.nextState;
        const stateMultiplier = effectiveState === MemoryItemState.WEAK ? 0.35 : 0.8;
        const evidenceMultiplier = 0.55 + decision.evidenceScore * 0.65;
        const usageMultiplier = 0.65 + decision.usageScore * 0.7;

        const rawIntervalMs = (
            baseHalfLifeDays
            * stabilityMultiplier
            * stateMultiplier
            * evidenceMultiplier
            * usageMultiplier
            * DAY_MS
        );

        const [minIntervalMs, maxIntervalMs] = this.getReviewBounds(memoryItem.kind, effectiveState);
        const intervalMs = this.clamp(
            rawIntervalMs,
            minIntervalMs,
            maxIntervalMs,
        );

        return new Date(reviewTime.getTime() + intervalMs);
    }

    getRetentionScore(memoryItem: Pick<
        MemoryItem,
        "confidence" | "kind" | "lastSeenAt" | "reinforcementCount" | "salience"
    >): number {
        const ageDays = this.getAgeInDays(memoryItem.lastSeenAt);
        if (ageDays <= 0) {
            return 1;
        }

        const effectiveHalfLifeDays = this.getMemoryItemBaseHalfLifeDays(memoryItem.kind)
            * this.getMemoryItemStabilityMultiplier(memoryItem);

        return Math.exp(-ageDays / Math.max(1, effectiveHalfLifeDays));
    }

    getUsageScore(memoryItem: Pick<
        MemoryItem,
        "lastRetrievedAt" | "retrievalCount"
    >): number {
        const retrievalFrequencyScore = 1 - Math.exp(-Math.min(memoryItem.retrievalCount, 20) / 4);
        const recencyScore = memoryItem.lastRetrievedAt
            ? Math.exp(-Math.max(0, this.getAgeInDays(memoryItem.lastRetrievedAt)) / 21)
            : 0;

        return this.clamp01(
            retrievalFrequencyScore * 0.55 + recencyScore * 0.45,
        );
    }

    getEvidenceScore(memoryItem: Pick<
        MemoryItem,
        "confidence" | "reinforcementCount" | "salience"
    >): number {
        const reinforcementScore = 1 - Math.exp(-Math.min(memoryItem.reinforcementCount, 15) / 3);
        const confidenceScore = Math.min(memoryItem.confidence, 100) / 100;
        const salienceScore = Math.min(memoryItem.salience, 100) / 100;

        return this.clamp01(
            reinforcementScore * 0.4
            + confidenceScore * 0.25
            + salienceScore * 0.35,
        );
    }

    private getMemoryItemBaseHalfLifeDays(kind: MemoryItemKind): number {
        switch (kind) {
            case MemoryItemKind.CONVERSATION_CALLBACK:
                return 21;
            case MemoryItemKind.TOPIC_INTEREST:
                return 60;
            case MemoryItemKind.GOAL:
                return 90;
            case MemoryItemKind.PREFERENCE:
                return 180;
            case MemoryItemKind.MISCONCEPTION:
            case MemoryItemKind.STRENGTH:
            case MemoryItemKind.DIFFICULTY:
                return 120;
        }
    }

    private getMemoryItemStabilityMultiplier(memoryItem: Pick<
        MemoryItem,
        "confidence" | "reinforcementCount" | "salience"
    >): number {
        return 1
            + Math.min(memoryItem.reinforcementCount, 10) * 0.35
            + Math.min(memoryItem.salience, 100) / 200
            + Math.min(memoryItem.confidence, 100) / 250;
    }

    private getAgeInDays(value: Date): number {
        return (Date.now() - value.getTime()) / (1000 * 60 * 60 * 24);
    }

    private getReviewBounds(
        kind: MemoryItemKind,
        state: MemoryItemState,
    ): [number, number] {
        if (state === MemoryItemState.WEAK) {
            switch (kind) {
                case MemoryItemKind.CONVERSATION_CALLBACK:
                    return [2 * HOUR_MS, 5 * DAY_MS];
                case MemoryItemKind.TOPIC_INTEREST:
                    return [6 * HOUR_MS, 14 * DAY_MS];
                case MemoryItemKind.GOAL:
                    return [8 * HOUR_MS, 21 * DAY_MS];
                case MemoryItemKind.PREFERENCE:
                    return [12 * HOUR_MS, 30 * DAY_MS];
                case MemoryItemKind.MISCONCEPTION:
                case MemoryItemKind.STRENGTH:
                case MemoryItemKind.DIFFICULTY:
                    return [4 * HOUR_MS, 14 * DAY_MS];
            }
        }

        switch (kind) {
            case MemoryItemKind.CONVERSATION_CALLBACK:
                return [6 * HOUR_MS, 21 * DAY_MS];
            case MemoryItemKind.TOPIC_INTEREST:
                return [1 * DAY_MS, 45 * DAY_MS];
            case MemoryItemKind.GOAL:
                return [1 * DAY_MS, 60 * DAY_MS];
            case MemoryItemKind.PREFERENCE:
                return [2 * DAY_MS, 120 * DAY_MS];
            case MemoryItemKind.MISCONCEPTION:
            case MemoryItemKind.STRENGTH:
            case MemoryItemKind.DIFFICULTY:
                return [12 * HOUR_MS, 45 * DAY_MS];
        }
    }

    private buildReason(
        retentionScore: number,
        evidenceScore: number,
        usageScore: number,
    ): string {
        const scores = [
            { key: "stale", value: retentionScore },
            { key: "low_evidence", value: evidenceScore },
            { key: "unused", value: usageScore },
        ].sort((left, right) => left.value - right.value);

        return scores
            .slice(0, 2)
            .map((score) => score.key)
            .join("+");
    }

    private clamp01(value: number): number {
        return Math.max(0, Math.min(1, value));
    }

    private clamp(value: number, min: number, max: number): number {
        return Math.max(min, Math.min(max, value));
    }
}

export default new MemoryRetentionPolicy();
