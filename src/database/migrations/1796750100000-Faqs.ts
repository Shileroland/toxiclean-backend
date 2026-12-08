import { MigrationInterface, QueryRunner } from 'typeorm';

export class Faqs1796750100000 implements MigrationInterface {
  name = 'Faqs1796750100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "faqs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "question" character varying(200) NOT NULL, "answer" text NOT NULL, "questionFr" character varying(200) NOT NULL DEFAULT '', "answerFr" text NOT NULL DEFAULT '', "pages" character varying(20) array NOT NULL DEFAULT '{}', "published" boolean NOT NULL DEFAULT false, "position" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_2ddf4f2c910f8e8fa2663a67bf0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c0b05d19dc8b1c8190763d6eff" ON "faqs" ("position") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c0b05d19dc8b1c8190763d6eff"`,
    );
    await queryRunner.query(`DROP TABLE "faqs"`);
  }
}
