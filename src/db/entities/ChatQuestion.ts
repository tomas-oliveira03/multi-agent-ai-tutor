import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from "typeorm"
import { QuestionGradeLabel, QuestionStatus } from "@/helpers/types";
import { Chat } from "./Chat";
import { Question } from "./Question";

@Entity()
export class ChatQuestion {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column({ type: "varchar" })
    chatId!: string;

    @Column({ type: "varchar" })
    questionId!: string;

    @Column({ type: "varchar" })
    status!: QuestionStatus;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamptz', nullable: true })
    answeredAt!: Date | null;

    @Column({ type: "varchar", nullable: true })
    gradeLabel!: QuestionGradeLabel | null;

    @Column({ type: "timestamptz", nullable: true })
    gradedAt!: Date | null;

    @ManyToOne(() => Chat)
    chat!: Chat;

    @ManyToOne(() => Question)
    question!: Question;
}
