import { MigrationInterface, QueryRunner } from "typeorm";

export class A1773769015592 implements MigrationInterface {
    name = 'A1773769015592'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "memory_episode" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "chat_id" uuid NOT NULL, "start_message_id" uuid NOT NULL, "end_message_id" uuid NOT NULL, "summary_short" text NOT NULL, "summary_long" text, "theme_key" character varying(160) NOT NULL, "theme_label" character varying(200) NOT NULL, "importance" integer NOT NULL, "confidence" integer NOT NULL, "source_message_count" integer NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, "chatId" uuid, "startMessageId" uuid, "endMessageId" uuid, CONSTRAINT "PK_73a4dc511f0cd68cbbe803f1e77" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_5940dc576ade9aaf867d948859" ON "memory_episode" ("user_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_8628b444fb24431c161813e23d" ON "memory_episode" ("chat_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_4b911914779d7f03d9ce7ef4e9" ON "memory_episode" ("theme_key") `);
        await queryRunner.query(`CREATE TABLE "memory_checkpoint" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "chat_id" uuid NOT NULL, "last_processed_message_id" uuid, "last_processed_message_created_at" TIMESTAMP WITH TIME ZONE, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, "chatId" uuid, "lastProcessedMessageId" uuid, CONSTRAINT "UQ_e9aa19462a297e5265bbfda36ee" UNIQUE ("chat_id"), CONSTRAINT "REL_c3d99ef789dd6d54b375d0476f" UNIQUE ("chatId"), CONSTRAINT "PK_137b423f21a1a948572e2c02333" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_b95f1f55e03f29c78065836284" ON "memory_checkpoint" ("user_id") `);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_a3d39d45bed68baa9609d47c0e8" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_4fa0999fc2507dbb6626cedc6b7" FOREIGN KEY ("chatId") REFERENCES "chat"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_548e53dc5bde371cc72da429d70" FOREIGN KEY ("startMessageId") REFERENCES "message"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_episode" ADD CONSTRAINT "FK_462849484daabce7535c82ba444" FOREIGN KEY ("endMessageId") REFERENCES "message"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ADD CONSTRAINT "FK_0ba6ffda48eb36914ba4f2230bf" FOREIGN KEY ("userId") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ADD CONSTRAINT "FK_c3d99ef789dd6d54b375d0476fe" FOREIGN KEY ("chatId") REFERENCES "chat"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" ADD CONSTRAINT "FK_5721db90f3d3d5c020bfd649523" FOREIGN KEY ("lastProcessedMessageId") REFERENCES "message"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" DROP CONSTRAINT "FK_5721db90f3d3d5c020bfd649523"`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" DROP CONSTRAINT "FK_c3d99ef789dd6d54b375d0476fe"`);
        await queryRunner.query(`ALTER TABLE "memory_checkpoint" DROP CONSTRAINT "FK_0ba6ffda48eb36914ba4f2230bf"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_462849484daabce7535c82ba444"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_548e53dc5bde371cc72da429d70"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_4fa0999fc2507dbb6626cedc6b7"`);
        await queryRunner.query(`ALTER TABLE "memory_episode" DROP CONSTRAINT "FK_a3d39d45bed68baa9609d47c0e8"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_b95f1f55e03f29c78065836284"`);
        await queryRunner.query(`DROP TABLE "memory_checkpoint"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_4b911914779d7f03d9ce7ef4e9"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_8628b444fb24431c161813e23d"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_5940dc576ade9aaf867d948859"`);
        await queryRunner.query(`DROP TABLE "memory_episode"`);
    }

}
