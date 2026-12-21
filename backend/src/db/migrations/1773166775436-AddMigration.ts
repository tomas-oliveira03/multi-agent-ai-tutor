import { MigrationInterface, QueryRunner } from "typeorm";

export class AddMigration1773166775436 implements MigrationInterface {
    name = 'AddMigration1773166775436'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "profile" DROP COLUMN "student_message_count"`);
        await queryRunner.query(`ALTER TABLE "chat" ADD "message_count" integer NOT NULL`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "chat" DROP COLUMN "message_count"`);
        await queryRunner.query(`ALTER TABLE "profile" ADD "student_message_count" integer NOT NULL`);
    }

}
