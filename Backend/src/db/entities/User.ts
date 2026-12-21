import { Column, Entity, Index, OneToMany, OneToOne, PrimaryGeneratedColumn } from "typeorm"
import { Chat } from "./Chat";
import { Profile } from "./Profile";
import { ChatQuestion } from "./ChatQuestion";
import { ProfileHistory } from "./ProfileHistory";
import { MemoryEpisode } from "./MemoryEpisode";
import { MemoryCheckpoint } from "./MemoryCheckpoint";
import { MemoryItem } from "./MemoryItem";

@Entity()
export class User {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Index()
    @Column({ type: "varchar", unique: true })
    email!: string;

    @Column({ type: "varchar", select: false })
    passwordHash!: string;

    @Column({ type: "varchar" })
    name!: string;

    @Column({ type: "date" })
    dateOfBirth!: Date;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;

    @OneToOne(() => Profile, (profile) => profile.user)
    profile!: Profile;

    @OneToMany(() => Chat, (chat) => chat.user)
    chats!: Chat[];

    @OneToMany(() => ChatQuestion, (chatQuestion) => chatQuestion.chat)
    chatQuestions!: ChatQuestion[];

    @OneToMany(() => ProfileHistory, (profileHistory) => profileHistory.user)
    profileHistories!: ProfileHistory[];

    @OneToMany(() => MemoryEpisode, (memoryEpisode) => memoryEpisode.user)
    memoryEpisodes!: MemoryEpisode[];

    @OneToMany(() => MemoryCheckpoint, (memoryCheckpoint) => memoryCheckpoint.user)
    memoryCheckpoints!: MemoryCheckpoint[];

    @OneToMany(() => MemoryItem, (memoryItem) => memoryItem.user)
    memoryItems!: MemoryItem[];

}
