import manifest from './content-manifest.json';

export const articles = manifest;

export const CV_URL =
  'https://docs.google.com/document/d/1ArRPUgr5nOuyppMEwJ7mimVP1TIVpP6MQ55SO3MCmtU/edit?usp=sharing';

export const CATEGORY_META = {
  'Web Security': { code: 'WEB', color: '#7dd3fc', label: 'Web Security' },
  'My CVE': { code: 'CVE', color: '#fda4af', label: 'My CVE' },
  'Mobile Security': { code: 'MOB', color: '#6ee7b7', label: 'Mobile Security' },
  'PHP Security': { code: 'PHP', color: '#c4b5fd', label: 'PHP Security' },
  'Offensive Security': { code: 'OPS', color: '#fcd34d', label: 'Offensive Security' },
  CTF: { code: 'CTF', color: '#93c5fd', label: 'CTF' },
};

export const categoryList = [...new Set(articles.map((article) => article.category))];

export const categorySlug = (category) =>
  category.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

export const categoryFromSlug = (slug) =>
  categoryList.find((category) => categorySlug(category) === slug);

export const thumbSrc = (article) => `./images/opt/thumbs/${article.slug}.webp`;
export const heroSrc = (article) => `./images/opt/heroes/${article.slug}.webp`;
export const articleHref = (slug) => `/blog/article/${slug}/`;

export const homeArticles = [
  ...articles.filter((article) => article.slug === 'php-security-cve-2026-151113-apache-uaf'),
  ...articles.filter((article) => article.slug === 'web-security-nemesiis-cve-2026-142748-analysis'),
  ...articles.filter((article) => article.slug === 'ctf-mulmusic-lumma-stealer'),
  ...articles.filter((article) => article.slug === 'mobile-security-no-escape'),
  ...articles.filter(
    (article) =>
      article.category === 'Mobile Security' &&
      !['mobile-security-no-escape', 'android-security-mobilehackinglabs-gussme'].includes(article.slug),
  ),
  ...articles.filter((article) =>
    ['offensive-security-use-dns-record-in-red-team', 'offensive-security-c2-server-via-youtube'].includes(
      article.slug,
    ),
  ),
  ...articles.filter((article) => article.category === 'My CVE'),
];

export const cveDisclosures = articles
  .map((article) => ({
    article,
    number: article.title.match(/CVE-\d{4}-\d+/i)?.[0]?.toUpperCase(),
  }))
  .filter(({ number }) => Boolean(number));

// On-demand full-text search index (0 bytes on initial load)
let searchIndexPromise = null;
let searchIndexCache = null;

export function loadSearchIndex() {
  if (searchIndexCache) return Promise.resolve(searchIndexCache);
  if (!searchIndexPromise) {
    searchIndexPromise = fetch('./search-index.json')
      .then((res) => (res.ok ? res.json() : {}))
      .then((data) => {
        searchIndexCache = data;
        return data;
      })
      .catch(() => ({}));
  }
  return searchIndexPromise;
}
