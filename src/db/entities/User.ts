import { Column, Entity, Index, OneToMany, OneToOne, PrimaryGeneratedColumn } from "typeorm"
import { Chat } from "./Chat";
import { Profile } from "./Profile";
import { ChatQuestion } from "./ChatQuestion";
import { ProfileHistory } from "./ProfileHistory";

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

}
