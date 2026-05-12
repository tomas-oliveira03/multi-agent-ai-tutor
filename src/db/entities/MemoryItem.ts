import { MemoryItemKind, MemoryItemState } from "@/helpers/types";
import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn } from "typeorm";
import { MemoryEpisode } from "./MemoryEpisode";
import { User } from "./User";

@Entity()
@Index(["userId", "dedupeKey"], { unique: true })
export class MemoryItem {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Index()
    @Column({ type: "uuid" })
    userId!: string;

    @Column({ type: "uuid" })
    sourceEpisodeId!: string;

    @Index()
    @Column({ type: "varchar", length: 40 })
    kind!: MemoryItemKind;

    @Index()
    @Column({ type: "varchar", length: 160 })
    themeKey!: string;

    @Column({ type: "text" })
    content!: string;

    @Column({ type: "varchar", length: 160 })
    dedupeKey!: string;

    @Column({ type: "int" })
    confidence!: number;

    @Column({ type: "int" })
    salience!: number;

    @Column({ type: "int", default: 1 })
    reinforcementCount!: number;

    @Index()
    @Column({ type: "varchar", length: 20, default: MemoryItemState.ACTIVE })
    state!: MemoryItemState;

    @Column({ type: "timestamptz" })
    firstSeenAt!: Date;

    @Column({ type: "timestamptz" })
    lastSeenAt!: Date;

    @Column({ type: "timestamptz", nullable: true })
    lastRetrievedAt!: Date | null;

    @Column({ type: "int", default: 0 })
    retrievalCount!: number;

    @Column({ type: "timestamptz", nullable: true })
    lastReviewedAt!: Date | null;

    @Index()
    @Column({ type: "timestamptz", nullable: true })
    nextReviewAt!: Date | null;

    @Column({ type: "varchar", length: 120, nullable: true })
    forgetReason!: string | null;

    @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
    createdAt!: Date;

    @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
    updatedAt!: Date;

    @Column({ type: "timestamptz", nullable: true })
    archivedAt!: Date | null;

    @ManyToOne(() => User)
    user!: User;

    @ManyToOne(() => MemoryEpisode)
    sourceEpisode!: MemoryEpisode;
}
