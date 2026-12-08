import { MigrationInterface, QueryRunner } from 'typeorm';

export class MsdsLibrary1796750900000 implements MigrationInterface {
  name = 'MsdsLibrary1796750900000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "msds_documents" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(150) NOT NULL, "language" character varying(2) NOT NULL, "revisionDate" date, "version" character varying(20) NOT NULL DEFAULT '', "regulatorReference" character varying(100) NOT NULL DEFAULT '', "file" jsonb NOT NULL, "folder" character varying(20) NOT NULL DEFAULT 'msds', "createdByName" character varying(120) NOT NULL DEFAULT '', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_3c15a7a9c9f59780ad816a5f79e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(`ALTER TABLE "products" ADD "msdsId" uuid`);
    await queryRunner.query(
      `ALTER TABLE "products" ADD CONSTRAINT "FK_81356f07c1312ad646c73ae7141" FOREIGN KEY ("msdsId") REFERENCES "msds_documents"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    // Each product's own sheet becomes a library document, still stored under products/.
    await queryRunner.query(
      `INSERT INTO "msds_documents" ("id", "name", "language", "file", "folder", "createdAt", "updatedAt")
       SELECT uuid_generate_v4(), left("name" || ' MSDS', 150), 'en', "safetyDataSheet", 'products', "updatedAt", "updatedAt"
       FROM "products" WHERE "safetyDataSheet" IS NOT NULL`,
    );
    await queryRunner.query(
      `UPDATE "products" p SET "msdsId" = d."id" FROM "msds_documents" d
       WHERE d."folder" = 'products' AND d."file" = p."safetyDataSheet"`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" DROP COLUMN "safetyDataSheet"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "products" ADD "safetyDataSheet" jsonb`,
    );
    // Only sheets still in products/ can go back; library uploads stay under msds/.
    await queryRunner.query(
      `UPDATE "products" p SET "safetyDataSheet" = d."file" FROM "msds_documents" d
       WHERE p."msdsId" = d."id" AND d."folder" = 'products'`,
    );
    await queryRunner.query(
      `ALTER TABLE "products" DROP CONSTRAINT "FK_81356f07c1312ad646c73ae7141"`,
    );
    await queryRunner.query(`ALTER TABLE "products" DROP COLUMN "msdsId"`);
    await queryRunner.query(`DROP TABLE "msds_documents"`);
  }
}
