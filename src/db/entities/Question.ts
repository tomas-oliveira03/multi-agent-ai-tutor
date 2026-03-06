import { BloomLevel, QuestionAnswer, QuestionType } from "@/helpers/types";
import { Column, Entity, Index, OneToMany, PrimaryGeneratedColumn } from "typeorm"
import { ChatQuestion } from "./ChatQuestion";

@Entity()
export class Question {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Index()
    @Column({ type: "varchar" })
    topic!: string;

    @Column({ type: "varchar" })
    type!: QuestionType;

    @Column({ type: "int" })
    difficultyLevel!: number;

    @Column({ type: "varchar" })
    bloomLevel!: BloomLevel;

    @Column({ type: "varchar" })
    content!: string;

    @Column({ type: "jsonb" })
    answer!: QuestionAnswer;

    @Column({ type: "varchar" })
    source!: string;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;


    @OneToMany(() => ChatQuestion, (chatQuestion) => chatQuestion.question)
    chatQuestions!: ChatQuestion[];
}
