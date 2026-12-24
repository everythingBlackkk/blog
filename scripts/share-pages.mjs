import { copyFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const manifest = JSON.parse(await readFile('src/content-manifest.json', 'utf8'));
const template = await readFile('dist/index.html', 'utf8');
const origin = 'https://everythingblackkk.github.io/blog/';

const escape = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

const tags = (title, description, url, image) => `<link rel="canonical" href="${escape(url)}" />
<meta property="og:type" content="article" />
<meta property="og:site_name" content="everythingBlackkk" />
<meta property="og:title" content="${escape(title)}" />
<meta property="og:description" content="${escape(description)}" />
<meta property="og:url" content="${escape(url)}" />
<meta property="og:image" content="${escape(image)}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${escape(title)}" />
<meta name="twitter:description" content="${escape(description)}" />
<meta name="twitter:image" content="${escape(image)}" />`;

await mkdir('dist/images/social', { recursive: true });

await Promise.all(
  manifest.map(async (article) => {
    const socialTarget = `dist/images/social/${article.slug}.jpg`;
    const sourceCover = join('public', article.cover.replace(/^\.\//, ''));
    try {
      await sharp(sourceCover)
        .rotate()
        .resize(1200, 630, { fit: 'cover', position: 'centre' })
        .jpeg({ quality: 82, mozjpeg: true })
        .toFile(socialTarget);
    } catch {
      const heroFallback = `dist/images/opt/heroes/${article.slug}.webp`;
      await sharp(heroFallback)
        .resize(1200, 630, { fit: 'cover', position: 'centre' })
        .jpeg({ quality: 82 })
        .toFile(socialTarget);
    }

    const coverUrl = new URL(`./images/social/${article.slug}.jpg`, origin).href;
    const url = `${origin}article/${article.slug}/`;
    const html = template
      .replace(/<title>.*?<\/title>/, `<title>${escape(article.title)} — everythingBlackkk</title>`)
      .replace(/<meta name="description"[^>]*>/, `<meta name="description" content="${escape(article.excerpt)}" />`)
      .replace('</head>', `${tags(article.title, article.excerpt, url, coverUrl)}\n</head>`);
    await mkdir(`dist/article/${article.slug}`, { recursive: true });
    await writeFile(`dist/article/${article.slug}/index.html`, html);
  }),
);

// Remove only the raw unoptimized copies that have WebP replacements (keep mulmusic for medium-import-mal-music.html)
const imageMap = JSON.parse(await readFile('src/generated-article-images.json', 'utf8'));
await Promise.all(
  Object.keys(imageMap)
    .filter((orig) => !orig.includes('/manual/mulmusic/'))
    .map((orig) => rm(join('dist', orig.replace(/^\.\//, '')), { force: true })),
);

await copyFile('dist/index.html', 'dist/404.html');
console.log(`Generated ${manifest.length} shareable article pages and cleaned redundant raw images from dist/.`);
