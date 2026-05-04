import { MigrationInterface, QueryRunner } from "typeorm";

export class AddDynamicMemoryReview1777420000000 implements MigrationInterface {
    name = "AddDynamicMemoryReview1777420000000";

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(
            `ALTER TABLE "memory_item" ADD "state" character varying(20) NOT NULL DEFAULT 'active'`,
        );
        await queryRunner.query(
            `ALTER TABLE "memory_item" ADD "last_retrieved_at" TIMESTAMP WITH TIME ZONE`,
        );
        await queryRunner.query(
            `ALTER TABLE "memory_item" ADD "retrieval_count" integer NOT NULL DEFAULT '0'`,
        );
        await queryRunner.query(
            `ALTER TABLE "memory_item" ADD "last_reviewed_at" TIMESTAMP WITH TIME ZONE`,
        );
        await queryRunner.query(
            `ALTER TABLE "memory_item" ADD "forget_reason" character varying(120)`,
        );
        await queryRunner.query(
            `CREATE INDEX "IDX_memory_item_state" ON "memory_item" ("state") `,
        );
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_memory_item_state"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "forget_reason"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "last_reviewed_at"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "retrieval_count"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "last_retrieved_at"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP COLUMN "state"`);
    }
}
