import { Column, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn } from "typeorm"
import { User } from "./User";
import { Detail, Style, Tone } from "@/helpers/types";

@Entity()
export class Profile {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column({ type: "varchar" })
    userId!: string;

    @Column({ type: "int" })
    studentMessageCount!: number;

    @Column({ type: "int" })
    globalLevel!: number;

    @Column({ type: "int" })
    confidence!: number;

    @Column({ type: "jsonb" })
    topicLevels!: Record<string, number>;

    @Column({ type: "simple-array" })
    strengths!: string[];

    @Column({ type: "simple-array" })
    difficulties!: string[];

    @Column({ type: "varchar" })
    preferedStyle!: Style;

    @Column({ type: "varchar" })
    preferedDetail!: Detail;

    @Column({ type: "varchar" })
    preferedTone!: Tone;

    @Column({ type: "text" })
    summary!: string;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;

    
    @OneToOne(() => User)
    @JoinColumn()
    user!: User;
}
