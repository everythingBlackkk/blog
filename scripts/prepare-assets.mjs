import { createHash } from 'node:crypto';
import { mkdir, readdir, readFile, stat, writeFile } from 'node:fs/promises';
import { dirname, extname, join, relative } from 'node:path';
import sharp from 'sharp';

const ROOT = new URL('../', import.meta.url);
const PUBLIC_DIR = new URL('public/', ROOT).pathname;
const OPT_DIR = join(PUBLIC_DIR, 'images', 'opt');
const MANIFEST_PATH = new URL('src/content-manifest.json', ROOT).pathname;
const CONTENT_DIR = new URL('src/content/', ROOT).pathname;
const ARTICLE_IMAGE_MAP_PATH = new URL('src/generated-article-images.json', ROOT).pathname;
const SEARCH_INDEX_PATH = join(PUBLIC_DIR, 'search-index.json');

const escapeXml = (s) =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

function wrapLines(text, maxChars = 28, maxLines = 3) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (candidate.length <= maxChars) {
      line = candidate;
    } else {
      if (line) lines.push(line);
      line = word;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (line && lines.length < maxLines) lines.push(line);
  if (lines.length === maxLines && words.join(' ').length > lines.join(' ').length) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/\s+\S*$/, '') + '…';
  }
  return lines;
}

function buildEditorialCoverSvg(article, index, width = 1200, height = 660) {
  const digest = createHash('sha256').update(article.slug).digest();
  const lines = wrapLines(article.title, 26, 3);
  const baseY = lines.length === 1 ? 356 : lines.length === 2 ? 320 : 284;
  const titleSvg = lines
    .map(
      (line, idx) =>
        `<text x="84" y="${baseY + idx * 66}" fill="#ededed" font-family="Inter, -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif" font-size="52" font-weight="640" letter-spacing="-1.3">${escapeXml(line)}</text>`,
    )
    .join('\n  ');

  const categoryUpper = escapeXml(article.category.toUpperCase());
  const num = String(index + 1).padStart(2, '0');
  const cx = Math.round(width * (0.68 + (digest[0] / 255) * 0.2));
  const cy = Math.round(height * (0.24 + (digest[1] / 255) * 0.3));

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M40 0H0V40" fill="none" stroke="#ffffff" stroke-opacity="0.045" stroke-width="1" />
    </pattern>
  </defs>
  <rect width="${width}" height="${height}" fill="#0f0f0f" />
  <rect width="${width}" height="${height}" fill="url(#grid)" />
  <path d="M 84 ${height - 135} L ${cx} ${cy} L ${width - 84} ${Math.round(height * 0.44)}" fill="none" stroke="#ffffff" stroke-opacity="0.1" stroke-width="1.5" stroke-dasharray="4 6" />
  <circle cx="${cx}" cy="${cy}" r="5" fill="#cfcfcf" />
  <circle cx="${cx}" cy="${cy}" r="14" fill="none" stroke="#ffffff" stroke-opacity="0.2" stroke-width="1" />
  <rect x="84" y="${baseY - 76}" width="32" height="2" fill="#999999" />
  <text x="128" y="${baseY - 70}" fill="#a6a6a6" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="18" letter-spacing="3">${num} / ${categoryUpper}</text>
  ${titleSvg}
  <line x1="84" y1="${height - 84}" x2="${width - 84}" y2="${height - 84}" stroke="#ffffff" stroke-opacity="0.1" stroke-width="1" />
  <text x="84" y="${height - 46}" fill="#767676" font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="17" letter-spacing="1.2">everythingBlackkk / research.notes</text>
</svg>`;
}

async function isFresh(srcPath, destPath) {
  try {
    const [srcStat, destStat] = await Promise.all([stat(srcPath), stat(destPath)]);
    return destStat.mtimeMs >= srcStat.mtimeMs && destStat.size > 0;
  } catch {
    return false;
  }
}

async function listRasterFiles(dir) {
  const results = [];
  async function walk(current) {
    let entries;
    try {
      entries = await readdir(current, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const full = join(current, entry.name);
      if (entry.isDirectory()) {
        await walk(full);
      } else {
        const ext = extname(entry.name).toLowerCase();
        if (['.png', '.jpg', '.jpeg', '.avif'].includes(ext)) {
          results.push(full);
        }
      }
    }
  }
  await walk(dir);
  return results;
}

async function runPool(items, concurrency, worker) {
  let cursor = 0;
  await Promise.all(
    Array.from({ length: Math.min(concurrency, items.length) }, async () => {
      while (cursor < items.length) {
        const index = cursor++;
        await worker(items[index], index);
      }
    }),
  );
}

function stripMarkdown(md) {
  return md
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    .replace(/[#>*_`~|{}\[\]\\]/g, ' ')
    .replace(/&\s*#?x?[0-9a-f]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function main() {
  const startTime = Date.now();
  const manifest = JSON.parse(await readFile(MANIFEST_PATH, 'utf8'));

  await Promise.all([
    mkdir(join(OPT_DIR, 'thumbs'), { recursive: true }),
    mkdir(join(OPT_DIR, 'heroes'), { recursive: true }),
    mkdir(join(OPT_DIR, 'content'), { recursive: true }),
  ]);

  // 1. Optimize avatar
  const avatarSrc = join(PUBLIC_DIR, 'avatar.jpg');
  const avatarDest = join(OPT_DIR, 'avatar.webp');
  if (!(await isFresh(avatarSrc, avatarDest))) {
    await sharp(avatarSrc)
      .resize(160, 160, { fit: 'cover', position: 'centre' })
      .webp({ quality: 88 })
      .toFile(avatarDest);
  }

  // 2. Optimize article card thumbnails & hero covers
  let generatedCovers = 0;
  await runPool(manifest, 6, async (article, index) => {
    const thumbDest = join(OPT_DIR, 'thumbs', `${article.slug}.webp`);
    const heroDest = join(OPT_DIR, 'heroes', `${article.slug}.webp`);
    const coverRel = article.cover.replace(/^\.\//, '');
    const coverSrc = join(PUBLIC_DIR, coverRel);
    const isSvg = article.cover.endsWith('.svg');

    if (isSvg) {
      const svgMarkup = buildEditorialCoverSvg(article, index, 1200, 660);
      const svgBuf = Buffer.from(svgMarkup);
      // Upgrade the generated SVG cover in public/images/covers too if it lives there
      if (coverRel.startsWith('images/covers/')) {
        await writeFile(coverSrc, svgMarkup);
      }
      await Promise.all([
        sharp(svgBuf).resize(760, 420, { fit: 'cover' }).webp({ quality: 84 }).toFile(thumbDest),
        sharp(svgBuf).resize(1280, 640, { fit: 'cover' }).webp({ quality: 86 }).toFile(heroDest),
      ]);
      generatedCovers += 1;
      return;
    }

    if (!(await isFresh(coverSrc, thumbDest))) {
      await sharp(coverSrc)
        .rotate()
        .resize(760, 420, { fit: 'cover', position: 'centre' })
        .webp({ quality: 82 })
        .toFile(thumbDest);
      generatedCovers += 1;
    }
    if (!(await isFresh(coverSrc, heroDest))) {
      await sharp(coverSrc)
        .rotate()
        .resize(1360, 760, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 84 })
        .toFile(heroDest);
    }
  });

  // 3. Optimize all in-article raster images & capture exact width/height metadata
  const rasterFiles = [
    ...(await listRasterFiles(join(PUBLIC_DIR, 'images', 'articles'))),
    ...(await listRasterFiles(join(PUBLIC_DIR, 'images', 'manual'))),
  ];

  const articleImageMap = {};
  let convertedImages = 0;

  await runPool(rasterFiles, 8, async (srcFile) => {
    const relFromImages = relative(join(PUBLIC_DIR, 'images'), srcFile);
    const webpRel = relFromImages.replace(/\.[^.]+$/, '.webp');
    const destFile = join(OPT_DIR, 'content', webpRel);
    await mkdir(dirname(destFile), { recursive: true });

    let meta;
    if (!(await isFresh(srcFile, destFile))) {
      const info = await sharp(srcFile)
        .rotate()
        .resize(1320, 1800, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 82, effort: 4 })
        .toFile(destFile);
      meta = { width: info.width, height: info.height };
      convertedImages += 1;
    } else {
      const existing = await sharp(destFile).metadata();
      meta = { width: existing.width, height: existing.height };
    }

    const originalUrl = `./images/${relFromImages.split('\\').join('/')}`;
    const optimizedUrl = `./images/opt/content/${webpRel.split('\\').join('/')}`;
    articleImageMap[originalUrl] = {
      src: optimizedUrl,
      w: meta.width,
      h: meta.height,
    };
  });

  await writeFile(ARTICLE_IMAGE_MAP_PATH, `${JSON.stringify(articleImageMap)}\n`);

  // 4. Generate compact on-demand search index (only fetched when user searches)
  const searchIndex = {};
  await Promise.all(
    manifest.map(async (article) => {
      try {
        const raw = await readFile(join(CONTENT_DIR, `${article.slug}.md`), 'utf8');
        searchIndex[article.slug] = stripMarkdown(raw).toLowerCase().slice(0, 4500);
      } catch {
        searchIndex[article.slug] = '';
      }
    }),
  );
  await writeFile(SEARCH_INDEX_PATH, JSON.stringify(searchIndex));

  const elapsed = ((Date.now() - startTime) / 1000).toFixed(2);
  console.log(
    `Assets prepared in ${elapsed}s (${manifest.length} covers [${generatedCovers} rebuilt], ${rasterFiles.length} article images [${convertedImages} rebuilt], search index written).`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
