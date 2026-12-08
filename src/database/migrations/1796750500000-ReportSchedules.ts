import { MigrationInterface, QueryRunner } from 'typeorm';

export class ReportSchedules1796750500000 implements MigrationInterface {
  name = 'ReportSchedules1796750500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "report_schedules" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "reportType" character varying(20) NOT NULL, "country" character varying(2) NOT NULL, "branch" character varying(100) NOT NULL DEFAULT '', "frequency" character varying(10) NOT NULL, "day" integer, "time" character varying(5) NOT NULL, "recipientIds" uuid array NOT NULL DEFAULT '{}', "format" character varying(3) NOT NULL, "nextRunAt" TIMESTAMP WITH TIME ZONE NOT NULL, "lastSentAt" TIMESTAMP WITH TIME ZONE, "createdByName" character varying(120) NOT NULL DEFAULT '', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_603f9cdaaf4c1193d7399c1e79c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a01b810445e2898874e7c96d53" ON "report_schedules" ("nextRunAt") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX "public"."IDX_a01b810445e2898874e7c96d53"`,
    );
    await queryRunner.query(`DROP TABLE "report_schedules"`);
  }
}
