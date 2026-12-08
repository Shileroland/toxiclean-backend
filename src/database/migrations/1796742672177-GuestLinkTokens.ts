import { MigrationInterface, QueryRunner } from 'typeorm';

export class GuestLinkTokens1796742672177 implements MigrationInterface {
  name = 'GuestLinkTokens1796742672177';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "guest_link_tokens" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "tokenHash" character(64) NOT NULL, "email" character varying(254) NOT NULL, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "usedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "userId" uuid, CONSTRAINT "PK_8173114292def582ae0f412d3a2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_7bfea93467115e2f474ad2a948" ON "guest_link_tokens"  ("tokenHash") `,
    );
    await queryRunner.query(
      `ALTER TABLE "guest_link_tokens" ADD CONSTRAINT "FK_e9ef1f289e15223424d8f633b65" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "guest_link_tokens" DROP CONSTRAINT "FK_e9ef1f289e15223424d8f633b65"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_7bfea93467115e2f474ad2a948"`,
    );
    await queryRunner.query(`DROP TABLE "guest_link_tokens"`);
  }
}
