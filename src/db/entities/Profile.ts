import { ProfileReview } from "@/helpers/types";
import { Column, Entity, JoinColumn, OneToOne, PrimaryGeneratedColumn } from "typeorm"
import { User } from "./User";

@Entity()
export class Profile {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column({ type: "varchar" })
    userId!: string;

    @Column({ type: "int" })
    studentMessageCount!: number;

    @Column({ type: "int" })
    proficiencyLevel!: number;

    @Column({ type: "jsonb" })
    profileReview!: ProfileReview;

    @Column({ type: "date" })
    lastProfiledAt!: Date;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    updatedAt!: Date;

    
    @OneToOne(() => User)
    @JoinColumn()
    user!: User;
}
