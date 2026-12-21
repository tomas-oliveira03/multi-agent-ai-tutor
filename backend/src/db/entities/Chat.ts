import { Column, Entity, ManyToOne, OneToMany, OneToOne, PrimaryGeneratedColumn } from "typeorm"
import { User } from "./User";
import { Message } from "./Message";
import { MemoryEpisode } from "./MemoryEpisode";
import { MemoryCheckpoint } from "./MemoryCheckpoint";

@Entity()
export class Chat {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column({ type: "varchar" })
    userId!: string;

    @Column({ type: "varchar" })
    previewText!: string;

    @Column({ type: "int" })
    messageCount!: number;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;

    @OneToMany(() => Message, (message) => message.chat)
    messages!: Message[];

    @OneToMany(() => MemoryEpisode, (memoryEpisode) => memoryEpisode.chat)
    memoryEpisodes!: MemoryEpisode[];

    @OneToOne(() => MemoryCheckpoint, (memoryCheckpoint) => memoryCheckpoint.chat)
    memoryCheckpoint!: MemoryCheckpoint;

    @ManyToOne(() => User)
    user!: User;
}
