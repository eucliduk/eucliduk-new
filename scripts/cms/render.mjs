import { escapeHTML as e, audiences } from './wordpress.mjs';

const labels = { article: 'Article', event: 'Event', resource: 'Resource' };
const dateText = date => new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'Europe/London' }).format(new Date(date));
const metadata = post => `${labels[post.kind]} · <time datetime="${e(post.date)}">${e(dateText(post.date))}</time>`;
const image = post => `<img src="${e(post.image)}" width="1200" height="675" alt="" loading="lazy" decoding="async">`;

export function articleCard(post) {
  return `<article class="news-feature">${image(post)}<div><p class="eyebrow">${metadata(post)}</p><h2><a href="${post.href}">${e(post.title)}</a></h2><p>${e(post.summary)}</p><a class="pill-link coral" href="${post.href}">Read more<span class="arrow" aria-hidden="true">↗</span></a></div></article>`;
}

export function collectionCard(post) {
  const event = post.kind === 'event';
  const tags = event ? [post.eventYear, ...(post.upcoming ? ['upcoming'] : [])] : post.audiences;
  return `<article id="member-${post.kind}-${post.id}" class="school-resource${event ? ' event-recording' : ''}" data-resource-item data-audiences="${tags.join(' ')}"><a class="school-resource-link" href="${post.href}"><div class="resource-card-image${event ? ' event-recording-image' : ''}">${image(post)}</div><div class="school-resource-body${event ? ' event-recording-body' : ''}"><p class="eyebrow">${event ? `Event · ${post.upcoming ? 'Upcoming · ' : ''}${post.eventYear}` : 'Resource'}</p><h2>${e(post.title)}</h2><p>${e(post.summary)}</p></div>${event ? '' : `<ul class="resource-tags school-resource-category" aria-label="Suitable audiences">${tags.map(tag => `<li><span>${audiences[tag]}</span></li>`).join('')}</ul>`}</a></article>`;
}

export function postContent(post) {
  const back = { article: ['press.html', 'Latest news'], event: ['events.html', 'Events'], resource: ['resources.html', 'Resources'] }[post.kind];
  return `<article class="cms-post"><header class="page-hero cms-post-header"><p><a href="${back[0]}">← ${back[1]}</a></p><p class="eyebrow">${labels[post.kind]}</p><h1>${e(post.title)}</h1><p>By ${e(post.author)} · Published <time datetime="${e(post.date)}">${e(dateText(post.date))}</time></p></header><div class="section content-section cms-body">${post.body}</div></article>`;
}

export function addContent(file, source, posts) {
  const articlePosts = posts.filter(post => post.kind === 'article');
  if (file === 'press.html' && articlePosts.length) {
    source = source.replace(/(<section class="section content-section" aria-label="News items">)([\s\S]*?)(<\/section>)/, (_all, open, body, close) => {
      const cards = [...body.matchAll(/<article class="news-feature">[\s\S]*?<\/article>/g)].map(([html]) => ({ html, date: html.match(/datetime="([^"]+)"/)?.[1] || '' }));
      cards.push(...articlePosts.map(post => ({ html: articleCard(post), date: post.date })));
      return open + '\n' + cards.sort((a, b) => b.date.localeCompare(a.date)).map(card => card.html).join('\n') + '\n' + close;
    });
  }
  for (const [page, kind, label] of [['events.html', 'event', 'Events'], ['resources.html', 'resource', 'Featured resources']]) {
    const collection = posts.filter(post => post.kind === kind);
    if (file !== page || !collection.length) continue;
    const marker = new RegExp(`(<section[^>]*data-resource-section[^>]*aria-label="${label}"[^>]*>)`);
    if (!marker.test(source)) throw new Error(`Missing ${page} collection insertion point.`);
    source = source.replace(marker, open => open + collection.map(collectionCard).join(''));
    if (kind === 'event') {
      const years = [...new Set([...source.matchAll(/data-resource-filter="((?:19|20|21)\d{2})"/g)].map(match => match[1]).concat(collection.map(post => post.eventYear)))].sort().reverse();
      source = source.replace(/<button[^>]*data-resource-filter="(?:19|20|21)\d{2}"[^>]*>[^<]*<\/button>/g, '');
      source = source.replace(/(<button[^>]*data-resource-filter="upcoming"[^>]*>[^<]*<\/button>)/, '$1' + years.map(year => `<button type="button" class="resource-filter" data-resource-filter="${year}" aria-pressed="false">${year}</button>`).join(''));
    }
  }
  return source;
}
