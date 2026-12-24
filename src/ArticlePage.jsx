import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import DOMPurify from 'dompurify';
import { marked } from 'marked';
import {
  ArrowLeft, ArrowRight, ArrowUp, BookOpen, ChevronDown, Clock, List, X,
} from 'lucide-react';
import hljs from './highlight';
import linkPreviews from './link-previews.json';
import articleImageMap from './generated-article-images.json';
import {
  CATEGORY_META,
  articleHref,
  articles,
  categorySlug,
  heroSrc,
} from './data';

// Lazy per-article markdown chunks — only the opened article is fetched!
const contentLoaders = import.meta.glob('./content/*.md', {
  query: '?raw',
  import: 'default',
});

const contentCache = new Map();

function youtubeId(url) {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) return parsed.pathname.slice(1);
    if (parsed.pathname.startsWith('/embed/')) return parsed.pathname.split('/')[2];
    return parsed.searchParams.get('v');
  } catch {
    return null;
  }
}

function headingBase(text) {
  return (
    text
      .toLowerCase()
      .replace(/<[^>]+>|[*_`]/g, '')
      .replace(/[^\p{L}\p{N}]+/gu, '-')
      .replace(/^-|-$/g, '') || 'section'
  );
}

function uniqueHeadingId(text, counts) {
  const base = headingBase(text);
  const count = counts.get(base) || 0;
  counts.set(base, count + 1);
  return count ? `${base}-${count + 1}` : base;
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function resolveArticleImage(src) {
  if (!src) return { src: '', w: null, h: null };
  const normalized = src.startsWith('./') ? src : src.startsWith('images/') ? `./${src}` : src;
  const hit = articleImageMap[normalized];
  if (hit) return { src: hit.src, w: hit.w, h: hit.h, fallback: normalized };
  return { src, w: null, h: null, fallback: null };
}

function rewriteHtmlImages(html) {
  return html.replace(/<img\b([^>]*?)src=["']([^"']+)["']([^>]*)>/gi, (match, before, src, after) => {
    if (/reference-thumbnail/.test(before + after) || /^https?:\/\//i.test(src)) return match;
    const resolved = resolveArticleImage(src);
    const attrs = `${before} ${after}`;
    const hasLoading = /\bloading=/i.test(attrs);
    const hasDecoding = /\bdecoding=/i.test(attrs);
    const hasWidth = /\bwidth=/i.test(attrs);
    const hasHeight = /\bheight=/i.test(attrs);
    const extra = [
      !hasLoading ? 'loading="lazy"' : '',
      !hasDecoding ? 'decoding="async"' : '',
      !hasWidth && resolved.w ? `width="${resolved.w}"` : '',
      !hasHeight && resolved.h ? `height="${resolved.h}"` : '',
      resolved.fallback ? `data-fallback="${escapeHtml(resolved.fallback)}"` : '',
    ]
      .filter(Boolean)
      .join(' ');
    return `<img${before}src="${escapeHtml(resolved.src)}"${after} ${extra}>`;
  });
}

function referenceCard(url, label) {
  if (!/^https?:\/\//i.test(url)) return '';
  const preview = linkPreviews[url] || {};
  let host = url;
  try {
    host = new URL(url).hostname;
  } catch {
    host = url;
  }
  const title = preview.title || label || host;
  const image = /^https?:\/\//i.test(preview.image || '')
    ? `<img src="${escapeHtml(preview.image)}" alt="" loading="lazy" decoding="async" />`
    : `<span class="reference-placeholder">${escapeHtml(host)}</span>`;
  return `<a class="reference-preview" href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer"><span class="reference-thumbnail">${image}</span><span class="reference-copy"><strong>${escapeHtml(title)}</strong>${preview.description ? `<span class="reference-description">${escapeHtml(preview.description)}</span>` : ''}<span class="reference-url">${escapeHtml(url)}</span></span></a>`;
}

function renderMarkdown(source) {
  const withEmbeds = source.replace(/<div data-embed="([^"]+)"><\/div>/g, (_match, url) => {
    const id = youtubeId(url);
    if (id) {
      return `<div class="video-wrap"><iframe src="https://www.youtube-nocookie.com/embed/${id}" title="YouTube reference" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe></div>`;
    }
    return referenceCard(url, 'Open referenced resource');
  });

  const renderer = new marked.Renderer();
  renderer.paragraph = function paragraph({ tokens }) {
    const links = tokens.filter((token) => token.type === 'link' && /^https?:\/\//i.test(token.href));
    const onlyLinks = tokens.every(
      (token) => token.type === 'link' || (token.type === 'text' && /^[\s.,;]*$/.test(token.text)),
    );
    const text = onlyLinks && links.length ? '' : `<p>${this.parser.parseInline(tokens)}</p>`;
    return (
      text +
      [...new Map(links.map((link) => [link.href, link])).values()]
        .map((link) => referenceCard(link.href, link.text))
        .join('')
    );
  };

  const headingCounts = new Map();
  renderer.heading = function heading({ tokens, depth }) {
    const label = this.parser.parseInline(tokens, this.parser.textRenderer);
    const id = uniqueHeadingId(label, headingCounts);
    return `<h${depth} id="${id}">${this.parser.parseInline(tokens)}</h${depth}>`;
  };

  renderer.image = function image({ href, title, text }) {
    const resolved = resolveArticleImage(href);
    const dims = resolved.w && resolved.h ? ` width="${resolved.w}" height="${resolved.h}"` : '';
    const fb = resolved.fallback ? ` data-fallback="${escapeHtml(resolved.fallback)}"` : '';
    const titleAttr = title ? ` title="${escapeHtml(title)}"` : '';
    return `<img src="${escapeHtml(resolved.src)}" alt="${escapeHtml(text || '')}"${titleAttr}${dims}${fb} loading="lazy" decoding="async" />`;
  };

  renderer.code = function code({ text, lang }) {
    const cleanLang = (lang || '').trim().split(/\s+/)[0].toLowerCase();
    let highlighted;
    if (cleanLang && hljs.getLanguage(cleanLang)) {
      highlighted = hljs.highlight(text, { language: cleanLang }).value;
    } else if (!cleanLang || cleanLang === 'text' || cleanLang === 'plaintext') {
      highlighted = escapeHtml(text);
    } else {
      highlighted = hljs.highlightAuto(text).value;
    }
    const langAttr =
      cleanLang && cleanLang !== 'text' && cleanLang !== 'plaintext'
        ? ` data-lang="${escapeHtml(cleanLang.toUpperCase())}"`
        : '';
    return `<pre${langAttr}><code class="hljs${cleanLang ? ` language-${escapeHtml(cleanLang)}` : ''}">${highlighted}</code></pre>`;
  };

  renderer.link = ({ href, title, text }) => {
    const external = /^https?:/.test(href);
    return `<a href="${href}"${title ? ` title="${title}"` : ''}${external ? ' target="_blank" rel="noreferrer"' : ''}>${text}</a>`;
  };

  const rawHtml = marked.parse(withEmbeds, { gfm: true, breaks: false, renderer });
  const rewritten = rewriteHtmlImages(rawHtml);

  return DOMPurify.sanitize(rewritten, {
    ADD_TAGS: ['iframe'],
    ADD_ATTR: ['allow', 'allowfullscreen', 'loading', 'decoding', 'target', 'rel', 'data-fallback', 'data-lang'],
  });
}

function getToc(content) {
  const counts = new Map();
  return [...content.matchAll(/^(##|###)\s+(.+)$/gm)]
    .map((match) => {
      const text = match[2].replace(/<[^>]+>|[*_`]/g, '').trim();
      return { level: match[1].length, text, id: uniqueHeadingId(text, counts) };
    })
    .slice(0, 24);
}

const MarkdownContent = memo(function MarkdownContent({ content }) {
  const rootRef = useRef(null);
  const [zoomed, setZoomed] = useState(null);

  const markup = useMemo(
    () => ({ __html: renderMarkdown(content.replace(/^#\s+.*$/m, '')) }),
    [content],
  );

  useEffect(() => {
    if (!zoomed) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') setZoomed(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [zoomed]);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return undefined;

    root.querySelectorAll('.reference-thumbnail img').forEach((image) => {
      const fallback = () => {
        const label = document.createElement('span');
        label.className = 'reference-placeholder';
        try {
          label.textContent = new URL(image.closest('a').href).hostname;
        } catch {
          label.textContent = 'link';
        }
        image.replaceWith(label);
      };
      image.addEventListener('error', fallback, { once: true });
      if (image.complete && !image.naturalWidth) fallback();
    });

    root.querySelectorAll('img[data-fallback]').forEach((image) => {
      const onError = () => {
        const fb = image.getAttribute('data-fallback');
        if (fb && image.getAttribute('src') !== fb) {
          image.removeAttribute('data-fallback');
          image.src = fb;
        }
      };
      image.addEventListener('error', onError, { once: true });
    });

    root.querySelectorAll('pre code').forEach((block) => {
      const pre = block.parentElement;
      if (pre.querySelector('.copy-code')) return;
      const button = document.createElement('button');
      button.className = 'copy-code';
      button.type = 'button';
      button.setAttribute('aria-label', 'Copy code');
      button.textContent = 'Copy';
      button.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(block.textContent || '');
          button.textContent = 'Copied';
          button.classList.add('is-copied');
          window.setTimeout(() => {
            button.textContent = 'Copy';
            button.classList.remove('is-copied');
          }, 1500);
        } catch {
          button.textContent = 'Failed';
        }
      });
      pre.append(button);
    });

    const onClick = (event) => {
      if (event.target.tagName === 'IMG' && !event.target.closest('.reference-preview')) {
        setZoomed({ src: event.target.currentSrc || event.target.src, alt: event.target.alt });
      }
    };
    root.addEventListener('click', onClick);
    return () => root.removeEventListener('click', onClick);
  }, [markup]);

  return (
    <>
      <div ref={rootRef} className="article-prose" dangerouslySetInnerHTML={markup} />
      {zoomed && (
        <button
          className="image-lightbox"
          onClick={() => setZoomed(null)}
          aria-label="Close image preview"
        >
          <X size={24} />
          <img src={zoomed.src} alt={zoomed.alt || ''} />
        </button>
      )}
    </>
  );
});

function ArticleTimeline({ toc, activeId, progress, onJump }) {
  const activeIndex = Math.max(
    0,
    toc.findIndex((item) => item.id === activeId),
  );
  const railFill = toc.length > 1 ? Math.min(100, (activeIndex / (toc.length - 1)) * 100) : progress * 100;

  return (
    <aside className="article-timeline" aria-label="Article timeline">
      <div className="timeline-card">
        <div className="timeline-head">
          <span className="timeline-kicker">TIMELINE</span>
          <span className="timeline-pct">{Math.round(progress * 100)}%</span>
        </div>
        <div className="timeline-meter" aria-hidden="true">
          <span style={{ transform: `scaleX(${Math.max(0.02, progress)})` }} />
        </div>
        {toc.length > 0 && (
          <nav className="timeline-list" aria-label="On this page">
            <span className="timeline-rail" aria-hidden="true">
              <span className="timeline-rail-fill" style={{ height: `${railFill}%` }} />
            </span>
            {toc.map((item, idx) => {
              const isActive = item.id === activeId;
              const isPassed = idx < activeIndex;
              return (
                <button
                  type="button"
                  key={item.id}
                  className={`timeline-item timeline-lvl-${item.level}${isActive ? ' is-active' : ''}${isPassed ? ' is-passed' : ''}`}
                  onClick={(e) => {
                    e.currentTarget.blur();
                    onJump(item.id);
                  }}
                  aria-current={isActive ? 'location' : undefined}
                >
                  <span className="timeline-dot" aria-hidden="true" />
                  <span className="timeline-label">{item.text}</span>
                </button>
              );
            })}
          </nav>
        )}
        <button
          type="button"
          className="timeline-top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          <ArrowUp size={13} />
          <span>Back to top</span>
        </button>
      </div>
    </aside>
  );
}

export default function ArticlePage({ slug, onNavigate }) {
  const article = articles.find((item) => item.slug === slug);
  const [content, setContent] = useState(() => contentCache.get(slug) || null);
  const [loading, setLoading] = useState(() => !contentCache.has(slug));
  const [activeId, setActiveId] = useState('');
  const [progress, setProgress] = useState(0);
  const [mobileTocOpen, setMobileTocOpen] = useState(false);
  const bodyRef = useRef(null);

  useEffect(() => {
    setMobileTocOpen(false);
    if (!article) return undefined;
    if (contentCache.has(slug)) {
      setContent(contentCache.get(slug));
      setLoading(false);
      return undefined;
    }
    let cancelled = false;
    setLoading(true);
    const loader = contentLoaders[`./content/${slug}.md`];
    if (!loader) {
      setContent('');
      setLoading(false);
      return undefined;
    }
    loader().then((raw) => {
      if (cancelled) return;
      contentCache.set(slug, raw);
      setContent(raw);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [slug, article]);

  const toc = useMemo(() => (content ? getToc(content) : []), [content]);

  useEffect(() => {
    if (toc.length && !activeId) setActiveId(toc[0].id);
  }, [toc]);

  useEffect(() => {
    let ticking = false;
    const updateScroll = () => {
      ticking = false;
      const doc = document.documentElement;
      const scrollable = Math.max(1, doc.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, window.scrollY / scrollable));
      setProgress(ratio);

      if (!toc.length) return;
      const offset = 132;
      let current = toc[0].id;
      for (let i = 0; i < toc.length; i++) {
        const el = document.getElementById(toc[i].id);
        if (el && el.getBoundingClientRect().top <= offset) {
          current = toc[i].id;
        }
      }
      setActiveId(current);
    };

    const onScroll = () => {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(updateScroll);
      }
    };

    updateScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [toc, loading]);

  const jumpTo = useCallback((id) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      setActiveId(id);
      setMobileTocOpen(false);
    }
  }, []);

  if (!article) {
    return (
      <main className="not-found">
        <span>404 / SIGNAL LOST</span>
        <h1>That field note doesn’t exist.</h1>
        <a href="#/" onClick={(e) => onNavigate(e, [])}>
          <ArrowLeft size={16} /> Return to the archive
        </a>
      </main>
    );
  }

  const currentIndex = articles.indexOf(article);
  const previous = articles[currentIndex - 1];
  const next = articles[currentIndex + 1];
  const meta = CATEGORY_META[article.category] || { code: 'LOG', color: '#7dd3fc' };

  return (
    <main className="article-page">
      <div className="reading-progress" aria-hidden="true">
        <span style={{ transform: `scaleX(${progress})` }} />
      </div>

      <div className="article-grid-shell">
        <div className="article-spacer" aria-hidden="true" />

        <div className="article-center-col" ref={bodyRef}>
          <header className="article-hero">
            <div className="article-breadcrumb">
              <a className="back-link" href="#/" onClick={(e) => onNavigate(e, [])}>
                <ArrowLeft size={14} /> All field notes
              </a>
              <span className="crumb-sep" aria-hidden="true">/</span>
              <a
                className="article-category-pill"
                href={`#/category/${categorySlug(article.category)}`}
                onClick={(e) => onNavigate(e, ['category', categorySlug(article.category)])}
                style={{ '--cat-color': meta.color }}
              >
                <i />
                <span>{article.category}</span>
              </a>
            </div>

            <h1>{article.title}</h1>
            <p className="article-lede">{article.excerpt}</p>

            <div className="article-stats-row">
              <span>
                <Clock size={14} />
                {article.readingTime || 3} min read
              </span>
              {article.wordCount ? (
                <span>
                  <BookOpen size={14} />
                  {article.wordCount.toLocaleString()} words
                </span>
              ) : null}
            </div>

            <div className="article-tags">
              {article.tags.map((tag) => (
                <span key={tag}>#{tag.replace(/\s+/g, '-').toLowerCase()}</span>
              ))}
            </div>

            <figure className="article-cover-frame">
              <img
                className="article-cover"
                src={heroSrc(article)}
                alt={`${article.title} cover`}
                fetchPriority="high"
                decoding="async"
                onError={(event) => {
                  const img = event.currentTarget;
                  if (img.dataset.step !== 'cover') {
                    img.dataset.step = 'cover';
                    img.src = article.cover;
                  } else if (img.dataset.step !== 'gen') {
                    img.dataset.step = 'gen';
                    img.src = article.generatedCover;
                  }
                }}
              />
            </figure>
          </header>

          {toc.length > 1 && (
            <div className="mobile-timeline">
              <button
                type="button"
                className="mobile-timeline-toggle"
                onClick={() => setMobileTocOpen((v) => !v)}
                aria-expanded={mobileTocOpen}
              >
                <span>
                  <List size={15} />
                  Article timeline ({toc.length} sections)
                </span>
                <ChevronDown size={16} className={mobileTocOpen ? 'is-rotated' : ''} />
              </button>
              {mobileTocOpen && (
                <div className="mobile-timeline-list">
                  {toc.map((item) => (
                    <button
                      type="button"
                      key={item.id}
                      className={`mobile-timeline-item lvl-${item.level}${item.id === activeId ? ' is-active' : ''}`}
                      onClick={() => jumpTo(item.id)}
                    >
                      <span className="timeline-dot" aria-hidden="true" />
                      <span>{item.text}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          <article className="article-body">
            {loading ? (
              <div className="article-skeleton" aria-label="Loading article">
                <span style={{ width: '92%' }} />
                <span style={{ width: '84%' }} />
                <span style={{ width: '96%' }} />
                <span style={{ width: '70%' }} />
              </div>
            ) : (
              <MarkdownContent content={content || ''} />
            )}
          </article>

          <nav className="article-pagination" aria-label="Article pagination">
            {previous ? (
              <a
                href={articleHref(previous.slug)}
                onClick={(e) => onNavigate(e, ['article', previous.slug])}
              >
                <ArrowLeft size={17} />
                <span>
                  <small>Previous writeup</small>
                  <strong>{previous.title}</strong>
                </span>
              </a>
            ) : (
              <span />
            )}
            {next ? (
              <a
                className="is-next"
                href={articleHref(next.slug)}
                onClick={(e) => onNavigate(e, ['article', next.slug])}
              >
                <span>
                  <small>Next writeup</small>
                  <strong>{next.title}</strong>
                </span>
                <ArrowRight size={17} />
              </a>
            ) : (
              <span />
            )}
          </nav>
        </div>

        <div className="article-timeline-col">
          <ArticleTimeline
            toc={toc}
            activeId={activeId}
            progress={progress}
            onJump={jumpTo}
          />
        </div>
      </div>
    </main>
  );
}
