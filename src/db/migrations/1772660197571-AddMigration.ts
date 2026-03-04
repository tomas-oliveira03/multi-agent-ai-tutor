import { MigrationInterface, QueryRunner } from "typeorm";

export class AddMigration1772660197571 implements MigrationInterface {
    name = 'AddMigration1772660197571'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "question" ADD "bloom_level" character varying NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "question" DROP COLUMN "bloom_level"`);
    }

}
