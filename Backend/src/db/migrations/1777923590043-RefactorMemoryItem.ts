import { MigrationInterface, QueryRunner } from "typeorm";

export class RefactorMemoryItem1777923590043 implements MigrationInterface {
    name = 'RefactorMemoryItem1777923590043'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "memory_item" ADD "state" character varying(20) NOT NULL DEFAULT 'active'`);
        await queryRunner.query(`ALTER TABLE "memory_item" ADD "last_retrieved_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "memory_item" ADD "retrieval_count" integer NOT NULL DEFAULT '0'`);
        await queryRunner.query(`ALTER TABLE "memory_item" ADD "last_reviewed_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "memory_item" ADD "next_review_at" TIMESTAMP WITH TIME ZONE`);
        await queryRunner.query(`ALTER TABLE "memory_item" ADD "forget_reason" character varying(120)`);
        await queryRunner.query(`CREATE INDEX "IDX_5e5781ad2ccce82579c78f0822" ON "memory_item" ("state") `);
        await queryRunner.query(`CREATE INDEX "IDX_37a275b38135bef2a32dab7a6b" ON "memory_item" ("next_review_at") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_37a275b38135bef2a32dab7a6b"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_5e5781ad2ccce82579c78f0822"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "forget_reason"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "next_review_at"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "last_reviewed_at"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "retrieval_count"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "last_retrieved_at"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "state"`);
    }

}
