import { MigrationInterface, QueryRunner } from "typeorm";

export class AddGradedLavel1776072398715 implements MigrationInterface {
    name = 'AddGradedLavel1776072398715'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "chat_question" ADD "grade_label" character varying`);
        await queryRunner.query(`ALTER TABLE "chat_question" ADD "graded_at" TIMESTAMP WITH TIME ZONE`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "chat_question" DROP COLUMN "graded_at"`);
        await queryRunner.query(`ALTER TABLE "chat_question" DROP COLUMN "grade_label"`);
    }

}
