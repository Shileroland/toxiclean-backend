import { MigrationInterface, QueryRunner } from 'typeorm';

/** The service pages the website shipped with, English and French, published. Skipped when pages exist. */
const PAGES = [
  {
    language: 'en',
    slug: 'fumigation-general-pest-control',
    category: 'fumigation-pest-control',
    image: '/images/services/fumigation-general.png',
    title: 'Fumigation & General Pest Control',
    summary:
      'Targeted treatment for pest problems in homes, farms, offices, warehouses, and commercial facilities.',
    content:
      '<p>This service is suitable for customers dealing with visible pests, recurring infestations, or preventive treatment needs across different property types.</p><h3>Coverage items</h3><ul><li><p>Cockroach control</p></li><li><p>Mosquito and fly control</p></li><li><p>Ant control</p></li><li><p>Rodent activity support</p></li><li><p>General fumigation</p></li><li><p>Preventive pest treatment</p></li><li><p>Facility pest-control support</p></li></ul>',
    position: 0,
  },
  {
    language: 'fr',
    slug: 'fumigation-general-pest-control',
    category: 'fumigation-pest-control',
    image: '/images/services/fumigation-general.png',
    title: 'Fumigation et lutte antiparasitaire générale',
    summary:
      'Un traitement ciblé des nuisibles dans les maisons, fermes, bureaux, entrepôts et locaux commerciaux.',
    content:
      '<p>Ce service convient aux clients confrontés à des nuisibles visibles, à des infestations récurrentes ou ayant des besoins de prévention, quel que soit le type de bâtiment.</p><h3>Interventions couvertes</h3><ul><li><p>Lutte contre les cafards</p></li><li><p>Lutte contre les moustiques et les mouches</p></li><li><p>Lutte contre les fourmis</p></li><li><p>Traitement contre les rongeurs</p></li><li><p>Fumigation générale</p></li><li><p>Traitement préventif</p></li><li><p>Lutte antiparasitaire pour établissements</p></li></ul>',
    position: 0,
  },
  {
    language: 'en',
    slug: 'termite-control',
    category: 'fumigation-pest-control',
    image: '/images/services/termite-control.png',
    title: 'Termite Control',
    summary:
      'Inspection and treatment for termites affecting wood, furniture, flooring, roofing, and building structures.',
    content:
      '<p>Inspection and treatment for termites affecting wood, furniture, flooring, roofing, and building structures.</p>',
    position: 1,
  },
  {
    language: 'fr',
    slug: 'termite-control',
    category: 'fumigation-pest-control',
    image: '/images/services/termite-control.png',
    title: 'Traitement anti-termites',
    summary:
      'Inspection et traitement des termites qui attaquent le bois, les meubles, les sols, les toitures et les structures.',
    content:
      '<p>Inspection et traitement des termites qui attaquent le bois, les meubles, les sols, les toitures et les structures.</p>',
    position: 1,
  },
  {
    language: 'en',
    slug: 'rodent-insect-control',
    category: 'fumigation-pest-control',
    image: '/images/services/rodent-insect.png',
    title: 'Rodent & Insect Control',
    summary:
      'Control for rats, cockroaches, mosquitoes, ants, flies, and other unwanted pests, with guidance to help prevent their return.',
    content:
      '<p>Control for rats, cockroaches, mosquitoes, ants, flies, and other unwanted pests, with guidance to help prevent their return.</p>',
    position: 2,
  },
  {
    language: 'fr',
    slug: 'rodent-insect-control',
    category: 'fumigation-pest-control',
    image: '/images/services/rodent-insect.png',
    title: 'Lutte contre les rongeurs et les insectes',
    summary:
      "Lutte contre les rats, cafards, moustiques, fourmis, mouches et autres nuisibles, avec des conseils pour éviter qu'ils ne reviennent.",
    content:
      "<p>Lutte contre les rats, cafards, moustiques, fourmis, mouches et autres nuisibles, avec des conseils pour éviter qu'ils ne reviennent.</p>",
    position: 2,
  },
  {
    language: 'en',
    slug: 'equipment-inspection-maintenance',
    category: 'equipment-technical',
    image: '/images/services/equipment-inspection.png',
    title: 'Equipment Inspection & Maintenance',
    summary:
      'Support for checking, maintaining, and keeping pest-control equipment ready for safe and reliable use.',
    content:
      '<p>Support for checking, maintaining, and keeping pest-control equipment ready for safe and reliable use.</p>',
    position: 3,
  },
  {
    language: 'fr',
    slug: 'equipment-inspection-maintenance',
    category: 'equipment-technical',
    image: '/images/services/equipment-inspection.png',
    title: 'Inspection et entretien des équipements',
    summary:
      'Contrôle et entretien de vos équipements de lutte antiparasitaire pour une utilisation sûre et fiable.',
    content:
      '<p>Contrôle et entretien de vos équipements de lutte antiparasitaire pour une utilisation sûre et fiable.</p>',
    position: 3,
  },
  {
    language: 'en',
    slug: 'equipment-setup-guidance',
    category: 'equipment-technical',
    image: '/images/services/equipment-setup.png',
    title: 'Equipment Setup & Usage Guidance',
    summary:
      'Practical support for customers who need help setting up or using spraying and fumigation equipment correctly.',
    content:
      '<p>Practical support for customers who need help setting up or using spraying and fumigation equipment correctly.</p>',
    position: 4,
  },
  {
    language: 'fr',
    slug: 'equipment-setup-guidance',
    category: 'equipment-technical',
    image: '/images/services/equipment-setup.png',
    title: 'Installation et prise en main des équipements',
    summary:
      'Une aide concrète pour installer ou utiliser correctement vos pulvérisateurs et équipements de fumigation.',
    content:
      '<p>Une aide concrète pour installer ou utiliser correctement vos pulvérisateurs et équipements de fumigation.</p>',
    position: 4,
  },
  {
    language: 'en',
    slug: 'spare-parts-repair',
    category: 'equipment-technical',
    image: '/images/services/spare-parts-repair.png',
    title: 'Spare Parts & Repair Support',
    summary:
      'Technical help for equipment parts, repairs, replacement needs, and compatibility checks.',
    content:
      '<p>Technical help for equipment parts, repairs, replacement needs, and compatibility checks.</p>',
    position: 5,
  },
  {
    language: 'fr',
    slug: 'spare-parts-repair',
    category: 'equipment-technical',
    image: '/images/services/spare-parts-repair.png',
    title: 'Pièces détachées et réparations',
    summary:
      'Une assistance technique pour les pièces, réparations, remplacements et vérifications de compatibilité.',
    content:
      '<p>Une assistance technique pour les pièces, réparations, remplacements et vérifications de compatibilité.</p>',
    position: 5,
  },
  {
    language: 'en',
    slug: 'specialised-treatments',
    category: 'specialised-treatments',
    image: '/images/services/specialised-treatments.png',
    title: 'Specialised Treatments',
    summary:
      'Planned pest-control treatments for facilities with specific health, safety, or operational requirements.',
    content:
      '<p>Planned pest-control treatments for facilities with specific health, safety, or operational requirements.</p>',
    position: 6,
  },
  {
    language: 'fr',
    slug: 'specialised-treatments',
    category: 'specialised-treatments',
    image: '/images/services/specialised-treatments.png',
    title: 'Traitements spécialisés',
    summary:
      'Des traitements planifiés pour les établissements ayant des exigences particulières en matière de santé, de sécurité ou de fonctionnement.',
    content:
      '<p>Des traitements planifiés pour les établissements ayant des exigences particulières en matière de santé, de sécurité ou de fonctionnement.</p>',
    position: 6,
  },
  {
    language: 'en',
    slug: 'compliance-documentation',
    category: 'specialised-treatments',
    image: '/images/services/compliance-documentation.png',
    title: 'Compliance & Documentation Support',
    summary:
      'Support with treatment records, chemical-use documentation, certificates, and service records where required.',
    content:
      '<p>Support with treatment records, chemical-use documentation, certificates, and service records where required.</p>',
    position: 7,
  },
  {
    language: 'fr',
    slug: 'compliance-documentation',
    category: 'specialised-treatments',
    image: '/images/services/compliance-documentation.png',
    title: 'Conformité et documentation',
    summary:
      "Fiches de traitement, documentation sur l'utilisation des produits chimiques, certificats et rapports d'intervention selon vos besoins.",
    content:
      "<p>Fiches de traitement, documentation sur l'utilisation des produits chimiques, certificats et rapports d'intervention selon vos besoins.</p>",
    position: 7,
  },
  {
    language: 'en',
    slug: 'recurring-facility-treatment',
    category: 'specialised-treatments',
    image: '/images/services/recurring-treatment.png',
    title: 'Recurring Facility Treatment',
    summary:
      'Scheduled pest-control support for businesses, institutions, and facilities that need routine treatment.',
    content:
      '<p>Scheduled pest-control support for businesses, institutions, and facilities that need routine treatment.</p>',
    position: 8,
  },
  {
    language: 'fr',
    slug: 'recurring-facility-treatment',
    category: 'specialised-treatments',
    image: '/images/services/recurring-treatment.png',
    title: 'Traitement périodique des établissements',
    summary:
      "Une lutte antiparasitaire programmée pour les entreprises, institutions et établissements qui ont besoin d'un traitement régulier.",
    content:
      "<p>Une lutte antiparasitaire programmée pour les entreprises, institutions et établissements qui ont besoin d'un traitement régulier.</p>",
    position: 8,
  },
];

export class SeedServicePages1796750700000 implements MigrationInterface {
  name = 'SeedServicePages1796750700000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const [{ count }] = (await queryRunner.query(
      'SELECT COUNT(*)::int AS count FROM "service_pages"',
    )) as { count: number }[];
    if (count > 0) return;
    for (const p of PAGES) {
      await queryRunner.query(
        `INSERT INTO "service_pages" ("language", "slug", "title", "category", "summary", "content", "readMinutes", "image", "position", "published", "publishedAt")
         VALUES ($1, $2, $3, $4, $5, $6, 1, $7, $8, true, now())`,
        [
          p.language,
          p.slug,
          p.title,
          p.category,
          p.summary,
          p.content,
          p.image,
          p.position,
        ],
      );
    }
  }

  public async down(): Promise<void> {
    // Seeded pages may have been edited since; leave them.
  }
}
