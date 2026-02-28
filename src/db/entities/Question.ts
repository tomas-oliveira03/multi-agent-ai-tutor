import { ProfileReview, QuestionType } from "@/helpers/types";
import { Column, Entity, PrimaryGeneratedColumn } from "typeorm"

@Entity()
export class Question {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column({ type: "varchar" })
    topic!: string;

    @Column({ type: "varchar" })
    type!: QuestionType;

    @Column({ type: "int" })
    difficultyLevel!: number;

    @Column({ type: "varchar" })
    content!: string;

    @Column({ type: "jsonb" })
    answer!: any;

    @Column({ type: "varchar" })
    source!: string;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;
}
