import { SenderType } from "@/helpers/types";
import { Column, Entity, ManyToOne, PrimaryGeneratedColumn } from "typeorm"
import { Chat } from "./Chat";

@Entity()
export class Message {
    @PrimaryGeneratedColumn("uuid")
    id!: string;

    @Column({ type: "varchar" })
    chatId!: string;

    @Column({ type: "varchar" })
    senderType!: SenderType;

    @Column({ type: "varchar" })
    content!: string;

    @Column({ type: 'timestamptz', default: () => 'CURRENT_TIMESTAMP' })
    createdAt!: Date;


    @ManyToOne(() => Chat)
    chat!: Chat;
    
}
