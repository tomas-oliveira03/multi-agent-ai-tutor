import { Column, Entity, ManyToOne, OneToMany, PrimaryGeneratedColumn } from "typeorm"
import { User } from "./User";
import { Message } from "./Message";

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

    @ManyToOne(() => User)
    user!: User;
}
