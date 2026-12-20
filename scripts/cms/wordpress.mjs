import sanitizeHtml from 'sanitize-html';
import he from 'he';

export const kinds = ['article', 'event', 'resource'];
export const audiences = { primary: 'Primary school', secondary: 'Secondary school', 'citizen-science': 'Citizen science', public: 'Public engagement' };
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
export const plainText = value => he.decode(sanitizeHtml(String(value ?? ''), { allowedTags: [], allowedAttributes: {}, nonTextTags: ['script', 'style', 'textarea', 'noscript'] })).replace(/\s+/g, ' ').trim();

export function siteName(value) {
  const site = String(value || '').trim().replace(/^https:\/\//, '').replace(/\/$/, '');
  if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.wordpress\.com$/.test(site)) {
    throw new Error('Set WORDPRESS_SITE to the new free site address, for example your-site.wordpress.com.');
  }
  return site;
}

function httpsURL(value, base) {
  if (typeof value !== 'string' || !value.trim()) return '';
  try {
    const url = new URL(value, base);
    return url.protocol === 'https:' && !url.username && !url.password ? url.href : '';
  } catch { return ''; }
}

export function cleanBody(html, sourceURL, localLinks = new Map()) {
  let headingLevel = 1;
  const cleanLink = href => {
    if (/^(mailto:|tel:)/i.test(href || '')) return href;
    const absolute = httpsURL(href, sourceURL);
    return localLinks.get(absolute) || absolute;
  };
  // WordPress layout/colour classes, arbitrary HTML, scripts, forms and embedded
  // players must not control the public site's presentation or behaviour.
  const body = sanitizeHtml(String(html || ''), {
    allowedTags: ['p', 'br', 'h2', 'h3', 'h4', 'strong', 'em', 'b', 'i', 'blockquote', 'ul', 'ol', 'li', 'a', 'figure', 'figcaption', 'img', 'hr', 'code', 'pre', 'sub', 'sup', 'div', 'table', 'caption', 'thead', 'tbody', 'tfoot', 'tr', 'th', 'td'],
    allowedAttributes: { a: ['href'], img: ['src', 'alt', 'width', 'height', 'loading', 'decoding'], th: ['scope', 'colspan', 'rowspan'], td: ['colspan', 'rowspan'], ol: ['start', 'reversed'] },
    allowedSchemes: ['https', 'mailto', 'tel'],
    allowedSchemesByTag: { img: ['https'] },
    allowProtocolRelative: false,
    transformTags: {
      a: (_tag, attributes) => {
        const href = cleanLink(attributes.href);
        return href ? { tagName: 'a', attribs: { href } } : { tagName: 'span', attribs: {} };
      },
      img: (_tag, attributes) => {
        const src = httpsURL(attributes.src, sourceURL);
        if (!src) throw new Error('An image needs a valid HTTPS image address.');
        if (!Object.hasOwn(attributes, 'alt')) throw new Error('An image is missing its alternative-text field. Add a description in WordPress, or mark it decorative.');
        const dimensions = Object.fromEntries(['width', 'height'].filter(key => /^[1-9]\d{0,4}$/.test(attributes[key] || '')).map(key => [key, attributes[key]]));
        return { tagName: 'img', attribs: { src, alt: attributes.alt, ...dimensions, loading: 'lazy', decoding: 'async' } };
      },
      ...Object.fromEntries(['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].map(tag => [tag, () => {
        headingLevel = Math.min(Math.max(2, Math.min(4, Number(tag.slice(1)))), headingLevel + 1);
        return { tagName: `h${headingLevel}`, attribs: {} };
      }]))
    },
    exclusiveFilter: frame => frame.tag === 'a' && !frame.attribs.href && !frame.text.trim()
  });
  // The standard WordPress table block writes its caption as figcaption.
  // Move that caption into the native table before adding the scroll wrapper.
  const withTableCaptions = body.replace(/<figure>\s*(<table>[\s\S]*?<\/table>)\s*<figcaption>([\s\S]*?)<\/figcaption>\s*<\/figure>/g, (_figure, table, caption) => table.replace('<table>', `<table><caption>${caption}</caption>`));
  const tables = withTableCaptions.replace(/<table>[\s\S]*?<\/table>/g, table => {
    if (!/<caption>\s*\S/.test(table) || !/<th(?:\s|>)/.test(table)) throw new Error('Each table needs a caption and header cells. Set those in WordPress before publishing.');
    return `<div class="cms-table-scroll" role="region" aria-label="Data table" tabindex="0">${table}</div>`;
  });
  const mediaLink = /<(?:iframe|video|audio)\b/i.test(html || '') ? `<p><a href="${escapeHTML(sourceURL)}">View this post’s media on WordPress</a>.</p>` : '';
  return tables + mediaLink;
}

export async function fetchPublished(site, { fetcher = fetch, maxPages = 100 } = {}) {
  site = siteName(site);
  const posts = [];
  let found;
  for (let page = 1; page <= maxPages; page++) {
    const url = new URL(`https://public-api.wordpress.com/rest/v1.1/sites/${site}/posts/`);
    url.search = new URLSearchParams({ number: '100', page: String(page), status: 'publish', type: 'post', order_by: 'ID', order: 'ASC' });
    const response = await fetcher(url, { signal: AbortSignal.timeout(30_000), redirect: 'error' });
    if (!response.ok) throw new Error(`WordPress returned HTTP ${response.status}. Check that the site is public. The current website has not been replaced.`);
    const text = await response.text();
    if (Buffer.byteLength(text) > 10_000_000) throw new Error('WordPress response is too large; reduce the number or size of posts.');
    const result = JSON.parse(text);
    if (!Number.isSafeInteger(result.found) || result.found < 0 || !Array.isArray(result.posts)) throw new Error('WordPress returned an unexpected post list.');
    if (found !== undefined && found !== result.found) throw new Error('Posts changed during the import. Retry to avoid publishing an incomplete list.');
    found = result.found;
    posts.push(...result.posts);
    if (posts.length === found) {
      if (new Set(posts.map(post => post.ID)).size !== posts.length) throw new Error('WordPress returned duplicate posts. Retry the import.');
      return posts;
    }
    if (!result.posts.length || posts.length > found) throw new Error('WordPress returned an incomplete post list.');
  }
  throw new Error('WordPress pagination limit reached. No partial import has been saved.');
}

export function prepareContent(rawPosts, config, { now = new Date() } = {}) {
  const site = siteName(config.site);
  const selected = [];
  for (const post of rawPosts) {
    // Check status again even though the endpoint was asked for published posts.
    if (post.status !== 'publish' || post.type !== 'post' || post.password || post.has_password) continue;
    const categories = Object.values(post.categories || {}).map(category => category.slug);
    const matching = kinds.filter(kind => categories.includes(config.categories[kind]));
    if (!matching.length) continue; // Including WordPress's initial sample post.
    if (matching.length !== 1) throw new Error(`Post ${post.ID}: choose just one of Articles, Events or Resources.`);
    if (!Number.isSafeInteger(post.ID) || post.ID < 1) throw new Error('A WordPress post has an invalid ID.');
    const date = new Date(post.date);
    if (!Number.isFinite(date.getTime())) throw new Error(`Post ${post.ID} has an invalid publication date.`);
    if (date > now) continue;
    const title = plainText(post.title);
    const sourceURL = httpsURL(post.URL);
    if (!title || !sourceURL || new URL(sourceURL).hostname !== site) throw new Error(`Post ${post.ID} needs a title and a public permalink on ${site}.`);
    const kind = matching[0];
    const tags = Object.values(post.tags || {}).map(tag => tag.slug);
    const years = tags.filter(tag => /^(19|20|21)\d{2}$/.test(tag));
    if (kind === 'event' && years.length !== 1) throw new Error(`Event “${title}”: add one tag for the event's year, for example 2027.`);
    const image = httpsURL(post.post_thumbnail?.URL || post.featured_image);
    selected.push({
      id: post.ID, kind, title, sourceURL,
      href: `member-${kind}-${post.ID}.html`,
      date: date.toISOString(), author: plainText(post.author?.name || 'Euclid UK'),
      summary: plainText(post.excerpt || post.content).slice(0, 320),
      image: image || 'images/euclid-gallery/01-deep-field-south.webp',
      audiences: kind === 'resource' ? (tags.filter(tag => Object.hasOwn(audiences, tag)).length ? tags.filter(tag => Object.hasOwn(audiences, tag)) : ['public']) : [],
      eventYear: kind === 'event' ? years[0] : null,
      upcoming: kind === 'event' && tags.includes('upcoming'),
      originalBody: post.content
    });
  }
  const links = new Map(selected.map(post => [post.sourceURL, post.href]));
  const posts = selected.map(({ originalBody, ...post }) => {
    let body;
    try { body = cleanBody(originalBody, post.sourceURL, links); }
    catch (error) { throw new Error(`Post “${post.title}”: ${error.message}`); }
    if (!plainText(body) && !/<img\b/.test(body)) throw new Error(`Post “${post.title}” needs some readable content.`);
    return { ...post, body };
  }).sort((a, b) => b.date.localeCompare(a.date) || b.id - a.id);
  return { version: 1, site, fetchedAt: now.toISOString(), posts };
}
