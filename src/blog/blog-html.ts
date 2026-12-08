import sanitizeHtml from 'sanitize-html';

/** Where article images may come from: uploads, or the website's bundled images. */
export const IMAGE_PATH =
  /^\/(api\/blog\/images\/[\w-]+\.(png|jpg)|images\/(blog|services)\/[\w-]+\.(png|jpg))$/;

/** Keeps only what the editor produces, so the website can render it as HTML. */
export function cleanHtml(html: string) {
  return sanitizeHtml(html, {
    allowedTags: [
      'p',
      'br',
      'h2',
      'h3',
      'strong',
      'b',
      'em',
      'i',
      'blockquote',
      'ul',
      'ol',
      'li',
      'a',
      'img',
    ],
    allowedAttributes: { a: ['href', 'rel', 'target'], img: ['src', 'alt'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowedSchemesAppliedToAttributes: ['href'],
    allowProtocolRelative: false,
    exclusiveFilter: (frame) =>
      frame.tag === 'img' && !IMAGE_PATH.test(frame.attribs.src ?? ''),
    transformTags: {
      b: 'strong',
      i: 'em',
      a: (tagName, attribs) => ({
        tagName,
        attribs: { ...attribs, rel: 'noopener noreferrer', target: '_blank' },
      }),
    },
  });
}

/** The text of the article, for word counts and search. */
export const plainText = (html: string) =>
  sanitizeHtml(html, { allowedTags: [], allowedAttributes: {} })
    .replace(/&[a-z]+;|&#\d+;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

export const wordCount = (html: string) => {
  const text = plainText(html);
  return text ? text.split(' ').length : 0;
};

/** At 200 words a minute, never under a minute. */
export const readMinutes = (html: string) =>
  Math.max(1, Math.ceil(wordCount(html) / 200));

/** No words and no pictures: nothing worth publishing. */
export const isEmptyArticle = (html: string) =>
  !plainText(html) && !html.includes('<img');
