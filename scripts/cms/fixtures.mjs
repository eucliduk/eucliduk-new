export const config = { site: 'euclid-members-example.wordpress.com', categories: { article: 'articles', event: 'events', resource: 'resources' } };
export function fixturePost(id, category = 'articles', overrides = {}) {
  return {
    ID: id, status: 'publish', type: 'post', title: 'A new view of the dark Universe',
    URL: `https://${config.site}/2026/11/20/post-${id}/`, date: '2026-11-20T12:00:00+00:00',
    author: { name: 'Euclid UK member' }, categories: { [category]: { slug: category } }, tags: {},
    excerpt: '<p>Discover how Euclid UK members are exploring the Universe.</p>',
    content: '<p>Euclid maps distant galaxies to help us understand how the Universe changes over time.</p><h2>Looking further</h2><p>Explore <a href="https://www.esa.int/">the European Space Agency website</a> for more information.</p>',
    ...overrides
  };
}
export const fixturePosts = [
  fixturePost(81001, 'articles', {
    title: 'Exploring galaxies together',
    content: '<p>Members share a new view of galaxies and explain how Euclid studies the dark Universe.</p><h2>What the data shows</h2><p>This demonstration includes text, links and a data table.</p><table><caption>Example observations</caption><thead><tr><th scope="col">Region</th><th scope="col">Example count</th></tr></thead><tbody><tr><th scope="row">Northern field</th><td>42</td></tr><tr><th scope="row">Southern field</th><td>36</td></tr></tbody></table><h3>Find out more</h3><p><a href="https://www.esa.int/">Explore Euclid at ESA</a></p><p>Long catalogue label: ' + 'Galaxy'.repeat(35) + '</p>'
  }),
  fixturePost(81002, 'events', {
    title: 'Meet the Euclid UK team',
    tags: { year: { slug: '2027' }, upcoming: { slug: 'upcoming' } },
    excerpt: '<p>Join us online on 15 March 2027 for an introduction to the Euclid mission.</p>',
    content: '<h2>When and where</h2><p>15 March 2027, 14:00–15:00 UK time. Online.</p><h2>Taking part</h2><p>This is demonstration content for the local preview.</p>'
  }),
  fixturePost(81003, 'resources', {
    title: 'A classroom guide to galaxies', tags: { secondary: { slug: 'secondary' }, public: { slug: 'public' } },
    content: '<p>A demonstration learning resource about how galaxies form.</p><h2>Explore the activity</h2><p>Suitable for secondary schools and public engagement.</p>'
  }),
  fixturePost(81004, 'articles', { status: 'draft', title: 'DRAFT MUST STAY PRIVATE' }),
  fixturePost(81005, 'articles', { has_password: true, title: 'PROTECTED MUST STAY PRIVATE' })
];
