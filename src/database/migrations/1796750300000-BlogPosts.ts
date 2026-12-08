import { MigrationInterface, QueryRunner } from 'typeorm';

export class BlogPosts1796750300000 implements MigrationInterface {
  name = 'BlogPosts1796750300000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "blog_posts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "language" character varying(2) NOT NULL, "slug" character varying(120) NOT NULL, "title" character varying(150) NOT NULL, "category" character varying(40) NOT NULL, "summary" character varying(200) NOT NULL, "content" text NOT NULL DEFAULT '', "readMinutes" integer NOT NULL DEFAULT '1', "image" character varying(200) NOT NULL DEFAULT '', "metaTitle" character varying(70) NOT NULL DEFAULT '', "metaDescription" character varying(160) NOT NULL DEFAULT '', "published" boolean NOT NULL DEFAULT false, "publishedAt" TIMESTAMP WITH TIME ZONE, "createdByName" character varying(120) NOT NULL DEFAULT '', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_dd2add25eac93daefc93da9d387" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_91d45944b10771a98d1200e105" ON "blog_posts" ("language", "slug") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_be1c80305e1b11c0a119aa190c" ON "blog_posts" ("publishedAt") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_1ee26ae26067da493f49690c21" ON "blog_posts" ("updatedAt") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_1ee26ae26067da493f49690c21"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_be1c80305e1b11c0a119aa190c"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_91d45944b10771a98d1200e105"`,
    );
    await queryRunner.query(`DROP TABLE "blog_posts"`);
  }
}
