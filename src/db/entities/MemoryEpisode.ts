import { Chat } from "./Chat";
import { MemoryItem } from "./MemoryItem";
import { Message } from "./Message";
import { User } from "./User";
import { Column, Entity, Index, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class MemoryEpisode {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Index()
    @Column({ type: "uuid" })
    userId!: string;

    @Index()
    @Column({ type: "uuid" })
    chatId!: string;

    @Column({ type: "uuid" })
    startMessageId!: string;

    @Column({ type: "uuid" })
    endMessageId!: string;

    @Column({ type: "text" })
    summaryShort!: string;

    @Column({ type: "text", nullable: true })
    summaryLong!: string | null;

    @Index()
    @Column({ type: "varchar", length: 160 })
    themeKey!: string;

    @Column({ type: "varchar", length: 200 })
    themeLabel!: string;

    @Column({ type: "int" })
    importance!: number;

    @Column({ type: "int" })
    confidence!: number;

    @Column({ type: "int" })
    sourceMessageCount!: number;

    @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
    createdAt!: Date;

    @ManyToOne(() => User, (user) => user.memoryEpisodes)
    user!: User;

    @ManyToOne(() => Chat, (chat) => chat.memoryEpisodes)
    chat!: Chat;

    @ManyToOne(() => Message)
    startMessage!: Message;

    @ManyToOne(() => Message)
    endMessage!: Message;

    @OneToMany(() => MemoryItem, (memoryItem) => memoryItem.sourceEpisode)
    memoryItems!: MemoryItem[];
}
