import { MigrationInterface, QueryRunner } from 'typeorm';

/** The articles the website shipped with, English and French, published. Skipped when posts exist. */
const POSTS = [
  {
    language: 'en',
    slug: 'reduce-cockroaches-in-kitchens',
    category: 'pest-prevention',
    image: '/images/blog/post-cockroaches.png',
    title: 'How to reduce cockroaches in kitchens and food areas',
    summary:
      'Simple prevention steps for keeping kitchens, restaurants, and food-handling spaces cleaner, safer, and less attractive to cockroaches.',
    content:
      '<p>Cockroaches are common in kitchens, restaurants, stores, and food-handling spaces because they are attracted to crumbs, moisture, waste, and hidden gaps. This guide explains simple prevention steps that can help keep food areas cleaner, safer, and less attractive to pests.</p><h2>Why cockroaches are common in food areas</h2><p>Kitchens and food spaces give cockroaches the things they need to survive: food, water, warmth, and hiding places.</p><p>Even small crumbs, open bins, leaking pipes, or unsealed food containers can make an area more attractive to pests. In busy homes, restaurants, hotels, and food-handling facilities, prevention needs to be consistent.</p><h3>Keep surfaces clean after food preparation</h3><p>Wipe counters, tables, sinks, and cooking areas after use. Pay attention to corners, under appliances, and spaces where food particles can easily collect.</p><p>Small food remains may look harmless, but they can attract pests over time.</p><h3>Store food in sealed containers</h3><p>Keep dry food, grains, snacks, and ingredients in sealed containers. Avoid leaving opened food packs on shelves or counters overnight.</p><p>For commercial spaces, storage rooms should be checked regularly to make sure bags, cartons, and containers are properly closed.</p><h3>Manage waste properly</h3><p>Use covered bins and empty them regularly. Food waste should not be left exposed, especially overnight.</p><p>In restaurants, hotels, and shared kitchens, waste areas should be cleaned frequently because they can quickly become pest attraction points.</p><h3>Check hidden spaces and entry points</h3><p>Cockroaches often hide behind cabinets, under sinks, behind appliances, and inside cracks or small openings.</p><p>Look out for gaps around pipes, wall edges, cupboards, and storage corners. These areas should be cleaned, monitored, and properly sealed where needed.</p><h3>Schedule professional inspection when signs continue</h3><p>Cleaning and prevention can reduce attraction, but repeated cockroach activity may need professional attention.</p><p>A trained pest-control team can inspect the space, identify hiding areas, and recommend the right treatment and aftercare steps.</p><blockquote><p><strong>Safety Note</strong></p><p>Do not apply unknown chemicals in kitchens, restaurants, or food-handling areas without professional guidance. Food areas require careful treatment to protect people, surfaces, utensils, and stored items.</p></blockquote>',
    readMinutes: 2,
    order: 0,
  },
  {
    language: 'en',
    slug: 'before-and-after-fumigation',
    category: 'fumigation-safety',
    image: '/images/blog/post-fumigation.png',
    title: 'What to expect before and after fumigation',
    summary:
      'A simple guide to preparing your space, staying safe during treatment, and knowing what to do after fumigation is complete.',
    content:
      '<p>A simple guide to preparing your space, staying safe during treatment, and knowing what to do after fumigation is complete.</p>',
    readMinutes: 1,
    order: 1,
  },
  {
    language: 'en',
    slug: 'choosing-the-right-sprayer',
    category: 'products-equipment',
    image: '/images/blog/post-sprayers.png',
    title: 'Choosing the right sprayer for farm and facility use',
    summary:
      'Understand the difference between handheld, backpack, and motorised sprayers before choosing equipment for your space or operation.',
    content:
      '<p>Understand the difference between handheld, backpack, and motorised sprayers before choosing equipment for your space or operation.</p>',
    readMinutes: 1,
    order: 2,
  },
  {
    language: 'fr',
    slug: 'reduce-cockroaches-in-kitchens',
    category: 'pest-prevention',
    image: '/images/blog/post-cockroaches.png',
    title:
      'Comment réduire les cafards dans les cuisines et les espaces alimentaires',
    summary:
      'Des gestes de prévention simples pour garder les cuisines, restaurants et espaces de manipulation des aliments plus propres, plus sûrs et moins attirants pour les cafards.',
    content:
      '<p>Les cafards sont fréquents dans les cuisines, restaurants, magasins et espaces de manipulation des aliments, car ils sont attirés par les miettes, l’humidité, les déchets et les recoins cachés. Ce guide présente des gestes de prévention simples pour garder ces espaces plus propres, plus sûrs et moins attirants pour les nuisibles.</p><h2>Pourquoi les cafards sont fréquents dans les espaces alimentaires</h2><p>Les cuisines et les espaces alimentaires offrent aux cafards tout ce dont ils ont besoin pour survivre : de la nourriture, de l’eau, de la chaleur et des cachettes.</p><p>Même de petites miettes, des poubelles ouvertes, des fuites ou des contenants mal fermés peuvent rendre un espace plus attirant pour les nuisibles. Dans les foyers, restaurants, hôtels et sites alimentaires très fréquentés, la prévention doit être régulière.</p><h3>Nettoyer les surfaces après la préparation des repas</h3><p>Essuyez les plans de travail, tables, éviers et zones de cuisson après utilisation. Faites attention aux coins, au-dessous des appareils et aux endroits où les restes de nourriture s’accumulent facilement.</p><p>De petits restes peuvent sembler sans importance, mais ils finissent par attirer les nuisibles.</p><h3>Conserver les aliments dans des contenants hermétiques</h3><p>Rangez les aliments secs, céréales, en-cas et ingrédients dans des contenants hermétiques. Évitez de laisser des paquets ouverts sur les étagères ou les plans de travail pendant la nuit.</p><p>Dans les locaux commerciaux, les réserves doivent être vérifiées régulièrement pour s’assurer que les sacs, cartons et contenants sont bien fermés.</p><h3>Bien gérer les déchets</h3><p>Utilisez des poubelles avec couvercle et videz-les régulièrement. Les déchets alimentaires ne doivent pas rester à l’air libre, surtout la nuit.</p><p>Dans les restaurants, hôtels et cuisines partagées, les zones à déchets doivent être nettoyées souvent, car elles attirent rapidement les nuisibles.</p><h3>Vérifier les recoins et les points d’entrée</h3><p>Les cafards se cachent souvent derrière les placards, sous les éviers, derrière les appareils et dans les fissures ou petites ouvertures.</p><p>Surveillez les interstices autour des tuyaux, le long des murs, dans les placards et les coins de rangement. Ces zones doivent être nettoyées, surveillées et colmatées si nécessaire.</p><h3>Faire appel à une inspection professionnelle si les signes persistent</h3><p>Le nettoyage et la prévention réduisent l’attrait des lieux, mais une présence répétée de cafards peut nécessiter l’intervention de professionnels.</p><p>Une équipe qualifiée peut inspecter les lieux, repérer les cachettes et recommander le traitement adapté ainsi que les mesures à prendre ensuite.</p><blockquote><p><strong>Consigne de sécurité</strong></p><p>N’utilisez pas de produits chimiques inconnus dans les cuisines, restaurants ou espaces de manipulation des aliments sans l’avis d’un professionnel. Ces espaces exigent un traitement soigneux pour protéger les personnes, les surfaces, les ustensiles et les denrées stockées.</p></blockquote>',
    readMinutes: 3,
    order: 0,
  },
  {
    language: 'fr',
    slug: 'before-and-after-fumigation',
    category: 'fumigation-safety',
    image: '/images/blog/post-fumigation.png',
    title: 'Ce qu’il faut savoir avant et après une fumigation',
    summary:
      'Un guide simple pour préparer vos locaux, rester en sécurité pendant le traitement et savoir quoi faire une fois la fumigation terminée.',
    content:
      '<p>Un guide simple pour préparer vos locaux, rester en sécurité pendant le traitement et savoir quoi faire une fois la fumigation terminée.</p>',
    readMinutes: 1,
    order: 1,
  },
  {
    language: 'fr',
    slug: 'choosing-the-right-sprayer',
    category: 'products-equipment',
    image: '/images/blog/post-sprayers.png',
    title: 'Bien choisir son pulvérisateur pour la ferme ou les établissements',
    summary:
      'Comprenez les différences entre pulvérisateurs à main, à dos et motorisés avant de choisir l’équipement adapté à vos besoins.',
    content:
      '<p>Comprenez les différences entre pulvérisateurs à main, à dos et motorisés avant de choisir l’équipement adapté à vos besoins.</p>',
    readMinutes: 1,
    order: 2,
  },
];

export class SeedBlogPosts1796750400000 implements MigrationInterface {
  name = 'SeedBlogPosts1796750400000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const [{ count }] = (await queryRunner.query(
      'SELECT COUNT(*)::int AS count FROM "blog_posts"',
    )) as { count: number }[];
    if (count > 0) return;
    for (const p of POSTS) {
      // Oldest first, a day apart, so the list keeps the original order.
      await queryRunner.query(
        `INSERT INTO "blog_posts" ("language", "slug", "title", "category", "summary", "content", "readMinutes", "image", "published", "publishedAt")
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, true, now() - ($9 || ' days')::interval)`,
        [
          p.language,
          p.slug,
          p.title,
          p.category,
          p.summary,
          p.content,
          p.readMinutes,
          p.image,
          String(p.order),
        ],
      );
    }
  }

  public async down(): Promise<void> {
    // Seeded posts may have been edited since; leave them.
  }
}
