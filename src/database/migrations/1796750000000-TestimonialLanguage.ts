import { MigrationInterface, QueryRunner } from 'typeorm';

export class TestimonialLanguage1796750000000 implements MigrationInterface {
  name = 'TestimonialLanguage1796750000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "testimonials" ADD "language" character varying(2) NOT NULL DEFAULT 'en'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "testimonials" DROP COLUMN "language"`,
    );
  }
}
