import { Chat } from "./Chat";
import { Message } from "./Message";
import { User } from "./User";
import { Column, Entity, Index, JoinColumn, ManyToOne, OneToOne, PrimaryGeneratedColumn } from "typeorm";

@Entity()
export class MemoryCheckpoint {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Index()
    @Column({ type: "uuid" })
    userId!: string;

    @Column({ type: "uuid", unique: true })
    chatId!: string;

    @Column({ type: "uuid" })
    lastProcessedMessageId!: string;

    @Column({ type: "timestamptz" })
    lastProcessedMessageCreatedAt!: Date;

    @Column({ type: "timestamptz", default: () => "CURRENT_TIMESTAMP" })
    updatedAt!: Date;

    @ManyToOne(() => User, (user) => user.memoryCheckpoints)
    @JoinColumn({ name: "userId" })
    user!: User;

    @OneToOne(() => Chat, (chat) => chat.memoryCheckpoint)
    chat!: Chat;

    @ManyToOne(() => Message)
    lastProcessedMessage!: Message;
}
