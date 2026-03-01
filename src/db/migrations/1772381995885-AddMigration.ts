import { MigrationInterface, QueryRunner } from "typeorm";

export class AddMigration1772381995885 implements MigrationInterface {
    name = 'AddMigration1772381995885'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "strengths"`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "strengths" text NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "difficulties"`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "difficulties" text NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "difficulties"`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "difficulties" character varying NOT NULL`);
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "strengths"`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "strengths" character varying NOT NULL`);
    }

}
