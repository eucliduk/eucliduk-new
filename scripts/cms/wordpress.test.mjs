import test from 'node:test';
import assert from 'node:assert/strict';
import { fetchPublished, prepareContent, siteName, cleanBody, plainText } from './wordpress.mjs';
import { addContent } from './render.mjs';
import { fixturePost, fixturePosts, config } from './fixtures.mjs';
import { mkdtemp, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const prepare = posts => prepareContent(posts, config, { now: new Date('2026-12-04T12:00:00Z') });
const response = value => ({ ok: true, text: async () => JSON.stringify(value) });

test('published, categorised posts only; drafts, protected, future and sample posts stay out', () => {
  const result = prepare([...fixturePosts, fixturePost(81006, 'articles', { date: '2030-01-01T12:00:00Z' }), fixturePost(81007, 'uncategorized')]);
  assert.equal(result.posts.length, 3);
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE|81006|81007|originalBody/);
  assert.deepEqual(result.posts.map(post => post.kind).sort(), ['article', 'event', 'resource']);
});

test('empty imports can remove every managed post without resurrecting old posts', () => {
  assert.deepEqual(prepare([]).posts, []);
});

test('pagination imports all posts, not only the first page', async () => {
  const calls = [];
  const posts = await fetchPublished(config.site, { fetcher: async url => {
    calls.push(url);
    return response({ found: 2, posts: [fixturePost(Number(url.searchParams.get('page')))] });
  } });
  assert.deepEqual(posts.map(post => post.ID), [1, 2]);
  assert.equal(calls[1].searchParams.get('status'), 'publish');
});

test('failed, partial, duplicate or changing responses cannot replace the saved site', async () => {
  await assert.rejects(fetchPublished(config.site, { fetcher: async () => ({ ok: false, status: 503 }) }), /HTTP 503/);
  await assert.rejects(fetchPublished(config.site, { fetcher: async () => response({ found: 2, posts: [] }) }), /incomplete/);
  await assert.rejects(fetchPublished(config.site, { fetcher: async () => response({ found: 2, posts: [fixturePost(1), fixturePost(1)] }) }), /duplicate/);
  let page = 0;
  await assert.rejects(fetchPublished(config.site, { fetcher: async () => response({ found: ++page + 1, posts: [fixturePost(page)] }) }), /changed/);
  await assert.rejects(fetchPublished(config.site, { maxPages: 1, fetcher: async () => response({ found: 2, posts: [fixturePost(1)] }) }), /limit/);
});

test('addresses cannot redirect the importer to other services or credentials', () => {
  assert.equal(siteName('https://euclid-members-example.wordpress.com/'), config.site);
  for (const address of ['', 'http://localhost', 'wordpress.com', 'name.wordpress.com@localhost', 'name.wordpress.com/path', 'name.wordpress.com.evil.test']) assert.throws(() => siteName(address));
});

test('scripts, event handlers, styles, untrusted players and unsafe links do not execute', () => {
  const body = cleanBody('<script>alert(1)</script><form><input></form><h1 style="color:red" id="main-content">Heading</h1><p onclick="alert(1)"><a href="javascript:alert(1)">Bad</a><a href="//example.org/good">Good</a></p><iframe src="https://example.org/movie"></iframe>', 'https://example.wordpress.com/post/');
  assert.doesNotMatch(body, /<script|<form|<input|<iframe|onclick|style=|javascript:|id=/);
  assert.match(body, /<h2>Heading<\/h2>/);
  assert.match(body, /href="https:\/\/example.org\/good"/);
  assert.match(body, /View this post’s media on WordPress/);
});

test('image descriptions are preserved, and malformed images stop an import', () => {
  assert.match(cleanBody('<img src="https://example.org/a.jpg" alt="A spiral galaxy" onerror="alert(1)">', 'https://example.wordpress.com/'), /alt="A spiral galaxy"/);
  assert.throws(() => cleanBody('<img src="https://example.org/a.jpg">', 'https://example.wordpress.com/'), /alternative-text/);
  assert.throws(() => cleanBody('<img src="data:image/svg+xml,test" alt="">', 'https://example.wordpress.com/'), /HTTPS/);
  assert.throws(() => cleanBody('<img alt="Missing source">', 'https://example.wordpress.com/'), /HTTPS/);
  assert.equal(cleanBody('<a>No link</a>', 'https://example.wordpress.com/'), 'No link');
});

test('headings stay below the title and cannot skip a level', () => {
  const body = cleanBody('<h4>First</h4><h6>Next</h6><h2>Another section</h2>', 'https://example.wordpress.com/');
  assert.equal(body, '<h2>First</h2><h3>Next</h3><h2>Another section</h2>');
});

test('tables need captions and headers, and get their own keyboard-accessible scroll region', () => {
  assert.throws(() => cleanBody('<table><tr><td>No headers</td></tr></table>', 'https://example.wordpress.com/'), /caption/);
  assert.match(prepare(fixturePosts).posts.find(post => post.kind === 'article').body, /class="cms-table-scroll".*tabindex="0"/);
  const table = cleanBody('<figure class="wp-block-table"><table><thead><tr><th>Column</th></tr></thead><tbody><tr><td>Value</td></tr></tbody></table><figcaption class="wp-element-caption">Observations</figcaption></figure>', 'https://example.wordpress.com/');
  assert.match(table, /<table><caption>Observations<\/caption>/);
});

test('internal post links point to the matching website page', () => {
  const first = fixturePost(1, 'articles', { content: `<p><a href="${fixturePost(2).URL}">Second story</a></p>` });
  assert.match(prepare([first, fixturePost(2)]).posts.find(post => post.id === 1).body, /href="member-article-2.html"/);
});

test('events need an explicit year and resources use the existing audience names', () => {
  assert.throws(() => prepare([fixturePost(1, 'events')]), /year/);
  assert.deepEqual(prepare([fixturePost(1, 'resources')]).posts[0].audiences, ['public']);
  assert.throws(() => prepare([fixturePost(1, 'articles', { categories: { article: { slug: 'articles' }, event: { slug: 'events' } } })]), /just one/);
});

test('author text is escaped and literal dollar sequences survive collection insertion', () => {
  const posts = prepare([fixturePost(1, 'resources', { title: '&lt;img onerror=bad&gt; $& $1', excerpt: 'A &amp; B' })]).posts;
  const html = addContent('resources.html', '<section data-resource-section aria-label="Featured resources"></section>', posts);
  assert.match(html, /&lt;img onerror=bad&gt; \$&amp; \$1/);
  assert.doesNotMatch(html, /<img onerror/);
  assert.equal(plainText('A &amp; B'), 'A & B');
});

test('generated search data preserves titles and cannot break out of its JSON script element', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'euclid-cms-build-'));
  const root = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
  try {
    const content = prepare([fixturePost(1, 'articles', { title: 'Galaxies &amp; &lt;/script&gt;&lt;script&gt;window.cmsUnsafe=true&lt;/script&gt;' })]);
    const snapshot = join(temporary, 'snapshot.json');
    const output = join(temporary, 'site');
    await writeFile(snapshot, JSON.stringify(content));
    const built = spawnSync(process.execPath, ['scripts/build_site.mjs', '--write', `--cms=${snapshot}`, `--out=${output}`], { cwd: root, encoding: 'utf8' });
    assert.equal(built.status, 0, built.stderr);
    const html = await readFile(join(output, 'member-article-1.html'), 'utf8');
    const json = html.match(/<script type="application\/json" id="site-search-index">([\s\S]*?)<\/script>/)[1];
    assert.doesNotMatch(json, /</);
    assert.equal(JSON.parse(json).find(entry => entry.href === 'member-article-1.html').title, content.posts[0].title);
    assert.doesNotMatch(html, /<script>window.cmsUnsafe/);
  } finally { await rm(temporary, { recursive: true, force: true }); }
});
