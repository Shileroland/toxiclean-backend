import { MigrationInterface, QueryRunner } from 'typeorm';

/** The FAQs the website showed before they moved into the admin: page, EN question/answer, FR. */
const FAQS: [string, string, string, string, string][] = [
  [
    'home',
    'What services does Toxiclean provide?',
    'Fumigation and general pest control, termite, rodent and insect control, specialised treatments, recurring facility treatment, and compliance and documentation support. We also supply fumigation machines, sprayers, chemicals, spare parts and safety equipment, with setup, inspection and repair support.',
    'Quels services propose Toxiclean ?',
    'Fumigation et lutte antiparasitaire générale, traitement des termites, des rongeurs et des insectes, traitements spécialisés, traitement périodique des installations, et accompagnement en conformité et documentation. Nous fournissons aussi des machines de fumigation, des pulvérisateurs, des produits chimiques, des pièces détachées et des équipements de sécurité, avec installation, inspection et réparation.',
  ],
  [
    'home',
    'Do I need to leave my space during treatment?',
    'It depends on the treatment and the space. After the initial assessment, our team tells you whether you need to step out, for how long, and how to prepare before we start.',
    'Dois-je quitter les lieux pendant le traitement ?',
    'Cela dépend du traitement et des lieux. Après l’évaluation initiale, notre équipe vous indique si vous devez sortir, pendant combien de temps, et comment vous préparer avant notre intervention.',
  ],
  [
    'home',
    'How long will the treatment last?',
    'It depends on the pest, the size of the space and the treatment used. We confirm the expected timing during the assessment and recommend follow-up visits where they are needed.',
    'Combien de temps dure le traitement ?',
    'Cela dépend du nuisible, de la taille des lieux et du traitement utilisé. Nous confirmons la durée prévue lors de l’évaluation et recommandons des visites de suivi si nécessaire.',
  ],
  [
    'home',
    'Are your treatments safe for humans and pets?',
    'We choose methods suited to each space and use approved products and professional equipment. Before treatment we give you clear instructions, including when it is safe for people and pets to return.',
    'Vos traitements sont-ils sans danger pour les humains et les animaux ?',
    'Nous choisissons des méthodes adaptées à chaque espace et utilisons des produits homologués et un équipement professionnel. Avant le traitement, nous vous donnons des consignes claires, notamment le moment où les personnes et les animaux peuvent revenir en toute sécurité.',
  ],
  [
    'services',
    'How do I book a service?',
    'Click “Book a Service” and share your space details, preferred date and contact information. Our team reviews your request and contacts you to confirm the next step. You can also reach us on WhatsApp.',
    'Comment réserver un service ?',
    'Cliquez sur « Réserver un service » et indiquez les détails des lieux, la date souhaitée et vos coordonnées. Notre équipe examine votre demande et vous contacte pour confirmer la suite. Vous pouvez aussi nous écrire sur WhatsApp.',
  ],
  [
    'services',
    'Do I need to know the exact pest before booking?',
    'No. Describe what you are seeing and we identify the pest activity during the initial assessment before confirming the treatment.',
    'Dois-je connaître le nuisible exact avant de réserver ?',
    'Non. Décrivez ce que vous observez : nous identifions l’activité des nuisibles lors de l’évaluation initiale avant de confirmer le traitement.',
  ],
  [
    'services',
    'Can Toxiclean support farms, businesses, and institutions?',
    'Yes. We support farms and agricultural businesses, commercial properties such as hotels, warehouses and food facilities, and institutions including schools, hospitals, NGOs and government agencies, with documentation where required.',
    'Toxiclean peut-il accompagner les fermes, entreprises et institutions ?',
    'Oui. Nous accompagnons les fermes et entreprises agricoles, les locaux commerciaux comme les hôtels, entrepôts et sites alimentaires, ainsi que les institutions comme les écoles, hôpitaux, ONG et administrations, avec la documentation nécessaire.',
  ],
  [
    'services',
    'Will I receive aftercare advice?',
    'Yes. After every treatment we explain what to do next and how to keep the space low-risk.',
    'Vais-je recevoir des conseils après le traitement ?',
    'Oui. Après chaque traitement, nous vous expliquons quoi faire ensuite et comment limiter les risques.',
  ],
  [
    'services',
    'Can I request recurring service?',
    'Yes. We offer recurring facility treatment, and where needed we recommend follow-up visits or a regular treatment plan.',
    'Puis-je demander un service périodique ?',
    'Oui. Nous proposons un traitement périodique des installations et, si nécessaire, recommandons des visites de suivi ou un plan de traitement régulier.',
  ],
  [
    'products',
    'Can I buy products directly online?',
    'Not directly. Add products to your request and submit your details. Our team then confirms availability, final pricing, payment and delivery or pickup with you.',
    'Puis-je acheter les produits directement en ligne ?',
    'Pas directement. Ajoutez les produits à votre demande et envoyez vos coordonnées. Notre équipe confirme ensuite avec vous la disponibilité, le prix final, le paiement et la livraison ou le retrait.',
  ],
  [
    'products',
    'What happens after I submit a product request?',
    'Our team reviews your request and contacts you to confirm availability, final pricing, payment, and delivery or pickup.',
    'Que se passe-t-il après l’envoi de ma demande ?',
    'Notre équipe examine votre demande et vous contacte pour confirmer la disponibilité, le prix final, le paiement et la livraison ou le retrait.',
  ],
  [
    'products',
    'Are all products available in Nigeria and Benin Republic?',
    'Availability differs by country. Each product page shows where it is available, and we confirm stock for your location when we review your request.',
    'Tous les produits sont-ils disponibles au Nigeria et au Bénin ?',
    'La disponibilité varie selon le pays. Chaque fiche produit indique où le produit est disponible, et nous confirmons le stock pour votre région lors de l’examen de votre demande.',
  ],
  [
    'products',
    'Can I request spare parts?',
    'Yes. Browse the Spare Parts category, or open a machine’s page to see compatible spare parts and accessories, then add what you need to your request.',
    'Puis-je demander des pièces détachées ?',
    'Oui. Parcourez la catégorie Pièces détachées, ou ouvrez la fiche d’une machine pour voir les pièces et accessoires compatibles, puis ajoutez ce qu’il vous faut à votre demande.',
  ],
  [
    'products',
    'Can I request products in bulk?',
    'Yes. Use “Request a Bulk Quote” to send your product requirements, quantity and location. We follow up with availability, pricing, payment and delivery options.',
    'Puis-je commander des produits en gros ?',
    'Oui. Utilisez « Demander un devis en gros » pour envoyer vos besoins, quantités et localisation. Nous revenons vers vous avec la disponibilité, les prix, le paiement et les options de livraison.',
  ],
];

/** Loads the website's existing FAQs, published and in their old order, unless FAQs exist. */
export class SeedFaqs1796750200000 implements MigrationInterface {
  name = 'SeedFaqs1796750200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const [{ count }] = (await queryRunner.query(
      `SELECT COUNT(*)::int AS count FROM "faqs"`,
    )) as { count: number }[];
    if (count > 0) return;
    for (const [
      i,
      [page, question, answer, questionFr, answerFr],
    ] of FAQS.entries()) {
      await queryRunner.query(
        `INSERT INTO "faqs" ("question", "answer", "questionFr", "answerFr", "pages", "published", "position") VALUES ($1, $2, $3, $4, ARRAY[$5]::varchar[], true, $6)`,
        [question, answer, questionFr, answerFr, page, i],
      );
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "faqs" WHERE "question" = ANY($1)`, [
      FAQS.map((f) => f[1]),
    ]);
  }
}
