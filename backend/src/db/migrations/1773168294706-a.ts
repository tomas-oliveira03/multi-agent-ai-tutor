import { MigrationInterface, QueryRunner } from "typeorm";

export class A1773168294706 implements MigrationInterface {
    name = 'A1773168294706'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "profile_history" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "global_level" integer NOT NULL, "confidence" integer NOT NULL, "topic_levels" jsonb NOT NULL, "strengths" text NOT NULL, "difficulties" text NOT NULL, "prefered_style" character varying NOT NULL, "prefered_detail" character varying NOT NULL, "prefered_tone" character varying NOT NULL, "summary" text NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_3e5fe326476761e53eaee46f9ee" PRIMARY KEY ("id"))`);
        await queryRunner.query(`ALTER TABLE "profile_history" ADD CONSTRAINT "FK_ab3c05b1d4f7a7b94fe5e88fadc" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "profile_history" DROP CONSTRAINT "FK_ab3c05b1d4f7a7b94fe5e88fadc"`);
        await queryRunner.query(`DROP TABLE "profile_history"`);
    }

}
