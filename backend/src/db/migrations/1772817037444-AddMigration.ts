import { MigrationInterface, QueryRunner } from "typeorm";

export class AddMigration1772817037444 implements MigrationInterface {
    name = 'AddMigration1772817037444'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE INDEX "IDX_10a9e7cce190de9da0c3c70eaf" ON "question" ("topic") `);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`DROP INDEX "public"."IDX_10a9e7cce190de9da0c3c70eaf"`);
    }

}
