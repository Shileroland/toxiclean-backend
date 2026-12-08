import { ConfigService } from '@nestjs/config';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MigrationInterface, QueryRunner } from 'typeorm';
import { StorageService } from '../../storage/storage.service.js';

/** The images the seeded blog posts and service pages pointed at in the webapp's public/. */
const IMAGES = [
  'blog/post-cockroaches.png',
  'blog/post-fumigation.png',
  'blog/post-sprayers.png',
  'services/compliance-documentation.png',
  'services/equipment-inspection.png',
  'services/equipment-setup.png',
  'services/fumigation-general.png',
  'services/recurring-treatment.png',
  'services/rodent-insect.png',
  'services/spare-parts-repair.png',
  'services/specialised-treatments.png',
  'services/termite-control.png',
];

/** From dist/database/migrations (or src/…) up to the repo root. */
const ASSETS = join(
  import.meta.dirname,
  '..',
  '..',
  '..',
  'assets',
  'content-images',
);

const fileName = (path: string) => path.replace('/', '-');
const oldUrl = (path: string) => `/images/${path}`;
const newUrl = (path: string) => `/api/blog/images/${fileName(path)}`;

/** A file that's already stored (a re-run) is fine. */
function alreadyStored(error: unknown) {
  const e = error as {
    code?: string;
    name?: string;
    $metadata?: { httpStatusCode?: number };
  };
  return (
    e.code === 'EEXIST' ||
    e.name === 'PreconditionFailed' ||
    e.$metadata?.httpStatusCode === 412
  );
}

/**
 * Moves the bundled blog and service-page images into storage (S3 when S3_BUCKET
 * is set) and points the seeded rows at them, like images uploaded from the admin.
 */
export class ContentImagesToStorage1796751100000 implements MigrationInterface {
  name = 'ContentImagesToStorage1796751100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const storage = new StorageService(new ConfigService());
    for (const path of IMAGES) {
      const used = (await queryRunner.query(
        `SELECT 1 FROM "blog_posts" WHERE "image" = $1
         UNION ALL SELECT 1 FROM "service_pages" WHERE "image" = $1 LIMIT 1`,
        [oldUrl(path)],
      )) as unknown[];
      if (used.length === 0) continue;

      const body = await readFile(join(ASSETS, path));
      await storage
        .put(`blog/${fileName(path)}`, body, 'image/png')
        .catch((error: unknown) => {
          if (!alreadyStored(error)) throw error;
        });
      for (const table of ['blog_posts', 'service_pages']) {
        await queryRunner.query(
          `UPDATE "${table}" SET "image" = $1 WHERE "image" = $2`,
          [newUrl(path), oldUrl(path)],
        );
      }
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const path of IMAGES) {
      for (const table of ['blog_posts', 'service_pages']) {
        await queryRunner.query(
          `UPDATE "${table}" SET "image" = $1 WHERE "image" = $2`,
          [oldUrl(path), newUrl(path)],
        );
      }
    }
  }
}
