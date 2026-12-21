import { MigrationInterface, QueryRunner } from "typeorm";

export class AddMigration1774112187231 implements MigrationInterface {
    name = 'AddMigration1774112187231'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`CREATE TABLE "memory_item" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "user_id" uuid NOT NULL, "source_episode_id" uuid NOT NULL, "kind" character varying(40) NOT NULL, "theme_key" character varying(160) NOT NULL, "content" text NOT NULL, "dedupe_key" character varying(160) NOT NULL, "confidence" integer NOT NULL, "salience" integer NOT NULL, "reinforcement_count" integer NOT NULL DEFAULT '1', "first_seen_at" TIMESTAMP WITH TIME ZONE NOT NULL, "last_seen_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "archived_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_65e57d0f5f35aece4d25fd6185d" PRIMARY KEY ("id"))`);
        await queryRunner.query(`CREATE INDEX "IDX_098166afa88ce1958261957876" ON "memory_item" ("user_id") `);
        await queryRunner.query(`CREATE INDEX "IDX_dc3e853922dc123dd2af8c3b38" ON "memory_item" ("kind") `);
        await queryRunner.query(`CREATE INDEX "IDX_f45e4112ae89ba3a4b9d9a0239" ON "memory_item" ("theme_key") `);
        await queryRunner.query(`CREATE UNIQUE INDEX "IDX_337792b2d2b3e77a23afe42f7c" ON "memory_item" ("user_id", "dedupe_key") `);
        await queryRunner.query(`ALTER TABLE "memory_item" ADD CONSTRAINT "FK_098166afa88ce19582619578763" FOREIGN KEY ("user_id") REFERENCES "user"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
        await queryRunner.query(`ALTER TABLE "memory_item" ADD CONSTRAINT "FK_96738f2eb2abea13cc21ae53fd5" FOREIGN KEY ("source_episode_id") REFERENCES "memory_episode"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "memory_item" DROP CONSTRAINT "FK_96738f2eb2abea13cc21ae53fd5"`);
        await queryRunner.query(`ALTER TABLE "memory_item" DROP CONSTRAINT "FK_098166afa88ce19582619578763"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_337792b2d2b3e77a23afe42f7c"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_f45e4112ae89ba3a4b9d9a0239"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_dc3e853922dc123dd2af8c3b38"`);
        await queryRunner.query(`DROP INDEX "public"."IDX_098166afa88ce1958261957876"`);
        await queryRunner.query(`DROP TABLE "memory_item"`);
    }

}
