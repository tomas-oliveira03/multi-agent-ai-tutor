import { MigrationInterface, QueryRunner } from "typeorm";

export class AddMigration1772366527392 implements MigrationInterface {
    name = 'AddMigration1772366527392'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "proficiency_level"`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "profile_review"`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "last_profiled_at"`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "global_level" integer NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "confidence" integer NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "topic_levels" jsonb NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "strengths" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "difficulties" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "prefered_style" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "prefered_detail" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "prefered_tone" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "summary" text NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "summary"`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "prefered_tone"`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "prefered_detail"`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "prefered_style"`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "difficulties"`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "strengths"`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "topic_levels"`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "confidence"`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "global_level"`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "last_profiled_at" date NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "profile_review" jsonb NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "proficiency_level" integer NOT NULL`);
    }

}
