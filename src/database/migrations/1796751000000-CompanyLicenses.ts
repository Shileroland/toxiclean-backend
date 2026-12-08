import { MigrationInterface, QueryRunner } from 'typeorm';

export class CompanyLicenses1796751000000 implements MigrationInterface {
  name = 'CompanyLicenses1796751000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "company_licenses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(150) NOT NULL, "number" character varying(60) NOT NULL, "issuingAuthority" character varying(150) NOT NULL, "country" character varying(2) NOT NULL, "issueDate" date NOT NULL, "expiryDate" date NOT NULL, "document" jsonb, "createdByName" character varying(120) NOT NULL DEFAULT '', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_3d69ede07da7e6f2e3d33591d4a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e84b844e0313cb8a1956e081ee" ON "company_licenses" ("country") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_39b949ca6ebdb1f4f016b7bb0e" ON "company_licenses" ("expiryDate") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_39b949ca6ebdb1f4f016b7bb0e"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e84b844e0313cb8a1956e081ee"`,
    );
    await queryRunner.query(`DROP TABLE "company_licenses"`);
  }
}
