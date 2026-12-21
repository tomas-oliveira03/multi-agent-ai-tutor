import { MigrationInterface, QueryRunner } from "typeorm";

export class B1773770827246 implements MigrationInterface {
    name = 'B1773770827246'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_a3d39d45bed68baa9609d47c0e8"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_4fa0999fc2507dbb6626cedc6b7"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_548e53dc5bde371cc72da429d70"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_462849484daabce7535c82ba444"`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" DROP CONSTRAINT "FK_c3d99ef789dd6d54b375d0476fe"`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" DROP CONSTRAINT "FK_5721db90f3d3d5c020bfd649523"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP COLUMN "userId"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP COLUMN "chatId"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP COLUMN "startMessageId"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP COLUMN "endMessageId"`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" DROP CONSTRAINT "REL_c3d99ef789dd6d54b375d0476f"`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" DROP COLUMN "chatId"`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" DROP COLUMN "lastProcessedMessageId"`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ALTER COLUMN "last_processed_message_id" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ALTER COLUMN "last_processed_message_created_at" SET NOT NULL`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_5940dc576ade9aaf867d948859a" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_8628b444fb24431c161813e23d0" FOREIGN KEY ("chat_id") REFERENCES "chat"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_c0bebcef155e93a405e507e42b0" FOREIGN KEY ("start_message_id") REFERENCES "message"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_c9dc532a7e73a2572d77af1645f" FOREIGN KEY ("end_message_id") REFERENCES "message"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ADD CONSTRAINT "FK_c831a8f52802c054e04f1b2637f" FOREIGN KEY ("last_processed_message_id") REFERENCES "message"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" DROP CONSTRAINT "FK_c831a8f52802c054e04f1b2637f"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_c9dc532a7e73a2572d77af1645f"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_c0bebcef155e93a405e507e42b0"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_8628b444fb24431c161813e23d0"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_5940dc576ade9aaf867d948859a"`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ALTER COLUMN "last_processed_message_created_at" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ALTER COLUMN "last_processed_message_id" DROP NOT NULL`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ADD "lastProcessedMessageId" uuid`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ADD "chatId" uuid`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ADD CONSTRAINT "REL_c3d99ef789dd6d54b375d0476f" UNIQUE ("chatId")`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD "endMessageId" uuid`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD "startMessageId" uuid`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD "chatId" uuid`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD "userId" uuid`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ADD CONSTRAINT "FK_5721db90f3d3d5c020bfd649523" FOREIGN KEY ("lastProcessedMessageId") REFERENCES "message"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ADD CONSTRAINT "FK_c3d99ef789dd6d54b375d0476fe" FOREIGN KEY ("chatId") REFERENCES "chat"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_462849484daabce7535c82ba444" FOREIGN KEY ("endMessageId") REFERENCES "message"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_548e53dc5bde371cc72da429d70" FOREIGN KEY ("startMessageId") REFERENCES "message"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_4fa0999fc2507dbb6626cedc6b7" FOREIGN KEY ("chatId") REFERENCES "chat"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_a3d39d45bed68baa9609d47c0e8" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

}
