import { MigrationInterface, QueryRunner } from 'typeorm';

export class ServicePages1796750600000 implements MigrationInterface {
  name = 'ServicePages1796750600000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "service_pages" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "language" character varying(2) NOT NULL, "slug" character varying(120) NOT NULL, "title" character varying(150) NOT NULL, "category" character varying(40) NOT NULL, "summary" character varying(200) NOT NULL, "content" text NOT NULL DEFAULT '', "readMinutes" integer NOT NULL DEFAULT '1', "image" character varying(200) NOT NULL DEFAULT '', "metaTitle" character varying(70) NOT NULL DEFAULT '', "metaDescription" character varying(160) NOT NULL DEFAULT '', "published" boolean NOT NULL DEFAULT false, "publishedAt" TIMESTAMP WITH TIME ZONE, "position" integer NOT NULL DEFAULT '1000', "createdByName" character varying(120) NOT NULL DEFAULT '', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_65e309ee709adecf4a6c57f4051" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_f48baf438fdd1fdc5d988ea66c" ON "service_pages" ("language", "slug") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ae0e123e2703681f901a1ce4e7" ON "service_pages" ("publishedAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_66975663c85b7510fb5f994584" ON "service_pages" ("updatedAt") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_66975663c85b7510fb5f994584"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_ae0e123e2703681f901a1ce4e7"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_f48baf438fdd1fdc5d988ea66c"`,
    );
    await queryRunner.query(`DROP TABLE "service_pages"`);
  }
}
