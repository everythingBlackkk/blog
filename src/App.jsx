import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  ChevronRight,
  Code2,
  ContactRound,
  FileUser,
  House,
  Menu,
  Search,
  Terminal,
  X,
} from 'lucide-react';
import GreenStormHero from './GreenStormHero';
import {
  CATEGORY_META,
  CV_URL,
  articleHref,
  articles,
  categoryFromSlug,
  categoryList,
  categorySlug,
  cveDisclosures,
  homeArticles,
  loadSearchIndex,
  thumbSrc,
} from './data';

const ArticlePage = lazy(() => import('./ArticlePage'));
const AsciiDevices = lazy(() => import('./AsciiDevices'));

function parseCurrentRoute() {
  const hash = window.location.hash.replace(/^#\/?/, '');
  if (window.location.hash) return hash.split('/').filter(Boolean);
  const match = window.location.pathname.match(/\/article\/([^/]+)/);
  return match ? ['article', match[1]] : [];
}

function useRouter() {
  const [route, setRoute] = useState(parseCurrentRoute);

  const navigate = useCallback((event, nextRoute) => {
    if (event) {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) {
        return;
      }
      event.preventDefault();
    }

    const basePrefix = window.location.pathname.startsWith('/blog') ? '/blog' : '';
    let url;
    if (nextRoute[0] === 'article' && nextRoute[1]) {
      url = `${basePrefix}/article/${nextRoute[1]}/`;
    } else if (nextRoute.length === 0) {
      url = `${basePrefix}/`;
    } else {
      url = `${basePrefix}/#/${nextRoute.join('/')}`;
    }

    window.history.pushState(null, '', url);
    setRoute(nextRoute);
    window.scrollTo({ top: 0, behavior: 'instant' });
  }, []);

  useEffect(() => {
    if (route[0] === 'article' && window.location.hash.startsWith('#/article/')) {
      const basePrefix = window.location.pathname.startsWith('/blog') ? '/blog' : '';
      window.history.replaceState(null, '', `${basePrefix}/article/${route[1]}/`);
    }
  }, [route]);

  useEffect(() => {
    const sync = () => {
      setRoute(parseCurrentRoute());
      window.scrollTo({ top: 0, behavior: 'instant' });
    };
    window.addEventListener('hashchange', sync);
    window.addEventListener('popstate', sync);
    return () => {
      window.removeEventListener('hashchange', sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  return [route, navigate];
}

function Header({ openSearch, onNavigate }) {
  const [open, setOpen] = useState(false);
  return (
    <header className="site-header">
      <div className="header-inner">
        <a className="brand" href="#/" onClick={(e) => onNavigate(e, [])} aria-label="everythingBlackkk home">
          <span className="brand-mark"><Terminal size={17} /></span>
          <span>everything<span>Blackkk</span></span>
        </a>
        <nav className={open ? 'nav-links is-open' : 'nav-links'} aria-label="Primary navigation">
          <a href="#/" onClick={(e) => { setOpen(false); onNavigate(e, []); }}>Articles</a>
          <a href="#/categories" onClick={(e) => { setOpen(false); onNavigate(e, ['categories']); }}>Categories</a>
          <a href="#/about" onClick={(e) => { setOpen(false); onNavigate(e, ['about']); }}>Whoami</a>
          <a href={CV_URL} target="_blank" rel="noreferrer">My CV <FileUser size={13} /></a>
          <a href="https://github.com/everythingBlackkk" target="_blank" rel="noreferrer">GitHub <ArrowUpRight size={13} /></a>
        </nav>
        <div className="header-actions">
          <button type="button" className="search-trigger" onClick={openSearch} aria-label="Search articles">
            <Search size={16} /><span>Search</span><kbd>⌘ K</kbd>
          </button>
          <button type="button" className="menu-button" onClick={() => setOpen(!open)} aria-label="Toggle menu">
            {open ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </div>
    </header>
  );
}

function PlatformMark({ type, children }) {
  return (
    <span className="platform-mark">
      {type === 'apple' ? (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M17.05 20.28c-.98.95-2.05.8-3.08.35-1.09-.46-2.09-.48-3.24 0-1.44.62-2.2.44-3.06-.35C2.79 16.88 3.22 9.4 8.94 9.08c1.38.07 2.35.76 3.16.8 1.2-.24 2.35-.93 3.63-.84 1.54.12 2.7.73 3.47 1.84-3.18 1.91-2.42 6.1.49 7.27-.58 1.53-1.33 3.04-2.64 4.13ZM12.03 8.93c-.15-2.27 1.69-4.15 3.8-4.33.29 2.62-2.38 4.58-3.8 4.33Z" />
        </svg>
      ) : (
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="m8.1 5.1-1.3-2a.55.55 0 0 1 .92-.6l1.37 2.1A7.7 7.7 0 0 1 12 4c1.04 0 2.02.2 2.91.6l1.37-2.1a.55.55 0 1 1 .92.6l-1.3 2A6.25 6.25 0 0 1 19 10H5a6.25 6.25 0 0 1 3.1-4.9ZM9 7.8a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6Zm6 0a.8.8 0 1 0 0-1.6.8.8 0 0 0 0 1.6ZM5 11h14v7.5A1.5 1.5 0 0 1 17.5 20H16v2h-2v-2h-4v2H8v-2H6.5A1.5 1.5 0 0 1 5 18.5V11Z" />
        </svg>
      )}
      {children}
    </span>
  );
}

function Hero({ onNavigate }) {
  return (
    <section className="hero" id="whoami">
      <div className="whoami-shell">
        <div className="whoami-command"><span>$</span> whoami</div>
        <div className="profile-identity">
          <img
            src="./images/opt/avatar.webp"
            alt="Yassin"
            width="56"
            height="56"
            fetchPriority="high"
            decoding="async"
            onError={(e) => {
              e.currentTarget.src = './avatar.jpg';
            }}
          />
          <div>
            <strong>Yassin</strong>
            <span>Security Researcher &amp; Software Developer</span>
            <small>
              Web · <PlatformMark type="android">Android</PlatformMark> ·{' '}
              <PlatformMark type="apple">iOS</PlatformMark> · Network
            </small>
          </div>
        </div>
        <div className="whoami-copy">
          <p>
            Hey, I’m Yassin. I specialize in vulnerability research, actively hunting for critical security bugs
            across <strong>Web</strong>, <PlatformMark type="android"><strong>Android</strong></PlatformMark>,{' '}
            <PlatformMark type="apple"><strong>iOS</strong></PlatformMark>, and <strong>Network</strong> environments.
          </p>
          <p>
            I also work on software development, with hands-on experience building projects and creating CTF
            challenges. I have a good understanding of CI/CD pipelines and modern development workflows.
          </p>
          <p>
            I code in C/C++, Python, and Java. I’m always pushing myself to learn, break, and deeply understand
            systems.
          </p>
          <p>
            My published disclosures include{' '}
            <a
              href={articleHref('my-cve-cve-2026-27593-critical')}
              onClick={(e) => onNavigate(e, ['article', 'my-cve-cve-2026-27593-critical'])}
            >
              CVE-2026-27593
            </a>
            ,{' '}
            <a
              href={articleHref('my-cve-cve-2026-33177-moderate')}
              onClick={(e) => onNavigate(e, ['article', 'my-cve-cve-2026-33177-moderate'])}
            >
              CVE-2026-33177
            </a>
            , and{' '}
            <a
              href={articleHref('my-cve-cve-2026-winter')}
              onClick={(e) => onNavigate(e, ['article', 'my-cve-cve-2026-winter'])}
            >
              CVE-2026-35445
            </a>
            .
          </p>
          <p>
            Find my work on{' '}
            <a href="https://github.com/everythingBlackkk" target="_blank" rel="noreferrer">
              GitHub
            </a>
            . You can also reach me through{' '}
            <a href="https://www.linkedin.com/in/everythingblackkk/" target="_blank" rel="noreferrer">
              LinkedIn
            </a>{' '}
            or{' '}
            <a href="https://x.com/iyassinmo" target="_blank" rel="noreferrer">
              X
            </a>
            .
          </p>
        </div>
        <p className="whoami-signoff">I love programming and I love hacking everything that is programmed.</p>
      </div>
    </section>
  );
}

function YouTubeSection() {
  return (
    <section className="youtube-panel" aria-label="YouTube channel">
      <div className="youtube-icon" aria-hidden="true">
        <svg viewBox="0 0 28 20" role="img">
          <path d="M27.4 3.1A3.5 3.5 0 0 0 25 0.6C22.8 0 18.1 0 14 0S5.2 0 3 .6A3.5 3.5 0 0 0 .6 3.1C0 5.3 0 7.8 0 10s0 4.7.6 6.9A3.5 3.5 0 0 0 3 19.4c2.2.6 6.9.6 11 .6s8.8 0 11-.6a3.5 3.5 0 0 0 2.4-2.5c.6-2.2.6-4.7.6-6.9s0-4.7-.6-6.9Z" />
          <path className="youtube-triangle" d="m11 14.3 7.3-4.3L11 5.7v8.6Z" />
        </svg>
      </div>
      <div>
        <span>VIDEO NOTES</span>
        <h2>everythingBlackkk on YouTube</h2>
        <p>Security research, technical walkthroughs, and practical explanations in video form.</p>
      </div>
      <a href="https://www.youtube.com/@everythingBlackkk" target="_blank" rel="noreferrer">
        Visit channel <ArrowUpRight size={15} />
      </a>
    </section>
  );
}

function CveMarquee({ onNavigate }) {
  const loopItems = [...cveDisclosures, ...cveDisclosures, ...cveDisclosures];
  return (
    <section className="cve-marquee" aria-label="Published CVE disclosures">
      <div className="cve-marquee-label">
        <span>DISCLOSURES</span>
        <small>Hover to pause</small>
      </div>
      <div className="cve-marquee-window">
        <div className="cve-marquee-track">
          {[0, 1].map((group) => (
            <div className="cve-marquee-group" aria-hidden={group === 1} key={group}>
              {loopItems.map(({ article, number }, index) => (
                <a
                  href={articleHref(article.slug)}
                  onClick={(e) => onNavigate(e, ['article', article.slug])}
                  key={`${group}-${article.slug}-${index}`}
                >
                  {number}
                </a>
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function ArticleCard({ article, onNavigate }) {
  const code = CATEGORY_META[article.category]?.code || 'LOG';
  return (
    <article className="article-card">
      <a
        className="card-cover"
        href={articleHref(article.slug)}
        onClick={(e) => onNavigate(e, ['article', article.slug])}
        aria-label={`Read ${article.title}`}
      >
        <img
          src={thumbSrc(article)}
          alt=""
          width="760"
          height="420"
          loading="lazy"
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
        <span className="cover-code">{code}</span>
      </a>
      <div className="card-body">
        <div className="card-meta">
          <a
            href={`#/category/${categorySlug(article.category)}`}
            onClick={(e) => onNavigate(e, ['category', categorySlug(article.category)])}
          >
            {article.category}
          </a>
        </div>
        <h3>
          <a
            href={articleHref(article.slug)}
            onClick={(e) => onNavigate(e, ['article', article.slug])}
          >
            {article.title}
          </a>
        </h3>
        <p>{article.excerpt}</p>
        <div className="card-footer">
          <div className="tag-list">
            {article.tags.slice(0, 3).map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>
          <a
            className="read-link"
            href={articleHref(article.slug)}
            onClick={(e) => onNavigate(e, ['article', article.slug])}
            aria-label={`Read ${article.title}`}
          >
            <ArrowRight size={17} />
          </a>
        </div>
      </div>
    </article>
  );
}

function CategoryDirectory({ onNavigate, compact = false }) {
  return (
    <section className={compact ? 'category-directory compact' : 'category-directory'} aria-label="Article categories">
      <div className="category-title">
        <span>BROWSE / TOPICS</span>
        <h2>Category</h2>
        <p>Choose a field and explore its technical writeups.</p>
      </div>
      <div className="category-grid">
        {categoryList.map((category) => {
          const count = articles.filter((article) => article.category === category).length;
          const code = CATEGORY_META[category]?.code || 'LOG';
          return (
            <a
              className="category-card"
              href={`#/category/${categorySlug(category)}`}
              onClick={(e) => onNavigate(e, ['category', categorySlug(category)])}
              key={category}
            >
              <span className="category-code">{code}</span>
              <span className="category-node-copy">
                <strong>{category}</strong>
                <small>
                  Browse {count} {count === 1 ? 'article' : 'articles'}
                </small>
              </span>
              <span className="category-count">{String(count).padStart(2, '0')}</span>
              <ChevronRight size={17} aria-hidden="true" />
            </a>
          );
        })}
      </div>
    </section>
  );
}

function ArticleExplorer({ onNavigate, initialQuery = '', initialCategory = 'All', sourceArticles = articles }) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState(initialCategory);
  const [fullTextIndex, setFullTextIndex] = useState(null);

  const categories = useMemo(
    () => ['All', ...new Set(sourceArticles.map((article) => article.category))],
    [sourceArticles],
  );

  useEffect(() => setCategory(initialCategory), [initialCategory]);

  useEffect(() => {
    if (query.trim().length >= 2 && !fullTextIndex) {
      loadSearchIndex().then((idx) => setFullTextIndex(idx));
    }
  }, [query, fullTextIndex]);

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return sourceArticles.filter((article) => {
      const categoryMatch = category === 'All' || article.category === category;
      if (!categoryMatch) return false;
      if (!needle) return true;
      const metaText = `${article.title} ${article.excerpt} ${article.tags.join(' ')} ${article.category}`.toLowerCase();
      if (metaText.includes(needle)) return true;
      return Boolean(fullTextIndex?.[article.slug]?.includes(needle));
    });
  }, [query, category, sourceArticles, fullTextIndex]);

  return (
    <section className="explorer" id="articles">
      <div className="section-heading">
        <div>
          <h2>Technical writing</h2>
        </div>
      </div>
      <div className="explorer-toolbar">
        <label className="inline-search">
          <Search size={18} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search titles, tags, or full text…"
          />
        </label>
        <span className="result-count">
          {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
        </span>
      </div>
      <div className="category-row" aria-label="Filter by category">
        {categories.map((item) => (
          <button
            type="button"
            key={item}
            className={category === item ? 'active' : ''}
            onClick={() => setCategory(item)}
          >
            {item}
          </button>
        ))}
      </div>
      {filtered.length ? (
        <div className="article-grid">
          {filtered.map((article) => (
            <ArticleCard article={article} onNavigate={onNavigate} key={article.slug} />
          ))}
        </div>
      ) : (
        <div className="empty-state">
          <Search size={26} />
          <h3>No matching field notes</h3>
          <p>Try a broader term or switch categories.</p>
        </div>
      )}
    </section>
  );
}

function DeferredWorkbench() {
  const sentinelRef = useRef(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || ready) return undefined;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setReady(true);
          observer.disconnect();
        }
      },
      { rootMargin: '260px' },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ready]);

  return (
    <div ref={sentinelRef}>
      {ready ? (
        <Suspense fallback={<div style={{ minHeight: 220 }} />}>
          <AsciiDevices />
        </Suspense>
      ) : (
        <div style={{ minHeight: 220 }} />
      )}
    </div>
  );
}

function Home({ onNavigate }) {
  return (
    <main className="home-page">
      <div className="page-shell">
        <Hero onNavigate={onNavigate} />
        <YouTubeSection />
        <CveMarquee onNavigate={onNavigate} />
        <CategoryDirectory onNavigate={onNavigate} compact />
        <ArticleExplorer onNavigate={onNavigate} sourceArticles={homeArticles} />
        <div className="home-read-more">
          <a href="#/categories" onClick={(e) => onNavigate(e, ['categories'])}>
            Read More <ArrowRight size={17} />
          </a>
        </div>
      </div>
    </main>
  );
}

function CategoriesPage({ onNavigate }) {
  return (
    <main className="categories-page">
      <div className="page-shell">
        <CategoryDirectory onNavigate={onNavigate} />
        <ArticleExplorer onNavigate={onNavigate} />
      </div>
    </main>
  );
}

function CategoryPage({ slug, onNavigate }) {
  const category = categoryFromSlug(slug);
  if (!category) return <NotFound onNavigate={onNavigate} />;
  return (
    <main className="categories-page">
      <div className="page-shell">
        <a className="back-link" href="#/categories" onClick={(e) => onNavigate(e, ['categories'])}>
          <ArrowLeft size={15} /> All categories
        </a>
        <ArticleExplorer onNavigate={onNavigate} initialCategory={category} />
      </div>
    </main>
  );
}

function AboutPage({ onNavigate }) {
  return (
    <main className="whoami-page">
      <div className="page-shell">
        <Hero onNavigate={onNavigate} />
      </div>
    </main>
  );
}

function SearchDialog({ open, onClose, onNavigate }) {
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [fullTextIndex, setFullTextIndex] = useState(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    setQuery('');
    setSelectedIndex(0);
    window.setTimeout(() => inputRef.current?.focus(), 40);
    if (!fullTextIndex) loadSearchIndex().then((idx) => setFullTextIndex(idx));
  }, [open, fullTextIndex]);

  const results = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return articles
      .filter((item) => {
        if (!needle) return true;
        const metaText = `${item.title} ${item.category} ${item.tags.join(' ')}`.toLowerCase();
        if (metaText.includes(needle)) return true;
        return Boolean(fullTextIndex?.[item.slug]?.includes(needle));
      })
      .slice(0, 8);
  }, [query, fullTextIndex]);

  useEffect(() => setSelectedIndex(0), [query]);

  if (!open) return null;

  const onKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelectedIndex((i) => Math.min(results.length - 1, i + 1));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelectedIndex((i) => Math.max(0, i - 1));
    } else if (event.key === 'Enter' && results[selectedIndex]) {
      event.preventDefault();
      const target = results[selectedIndex];
      onClose();
      onNavigate(null, ['article', target.slug]);
    }
  };

  return (
    <div className="dialog-backdrop" onMouseDown={onClose}>
      <div
        className="search-dialog"
        onMouseDown={(event) => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Search articles"
      >
        <div className="dialog-input">
          <Search size={20} />
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onKeyDown}
            placeholder="Search the archive…"
          />
          <button type="button" onClick={onClose} aria-label="Close search">
            <X size={18} />
          </button>
        </div>
        <div className="dialog-results">
          {results.map((article, idx) => (
            <a
              href={articleHref(article.slug)}
              className={idx === selectedIndex ? 'is-selected' : ''}
              onMouseEnter={() => setSelectedIndex(idx)}
              onClick={(e) => {
                onClose();
                onNavigate(e, ['article', article.slug]);
              }}
              key={article.slug}
            >
              <span className="result-icon">{CATEGORY_META[article.category]?.code || 'LOG'}</span>
              <span>
                <strong>{article.title}</strong>
                <small>{article.category}</small>
              </span>
              <ChevronRight size={17} />
            </a>
          ))}
        </div>
        <div className="dialog-hint">
          <span>
            <kbd>↵</kbd> open
          </span>
          <span>
            <kbd>esc</kbd> close
          </span>
          <span>{articles.length} indexed articles</span>
        </div>
      </div>
    </div>
  );
}

function NotFound({ onNavigate }) {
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

function Footer({ onNavigate }) {
  return (
    <footer>
      <div className="page-shell footer-inner">
        <div>
          <span className="footer-logo">eB.</span>
          <p>Security research and engineering field notes by Yassin.</p>
        </div>
        <div className="footer-links">
          <a href="#/" onClick={(e) => onNavigate(e, [])}>Archive</a>
          <a href="#/categories" onClick={(e) => onNavigate(e, ['categories'])}>Categories</a>
          <a href="#/about" onClick={(e) => onNavigate(e, ['about'])}>Whoami</a>
          <a href="https://github.com/everythingBlackkk" target="_blank" rel="noreferrer">GitHub</a>
        </div>
        <p className="copyright">© {new Date().getFullYear()} everythingBlackkk</p>
      </div>
    </footer>
  );
}

function FloatingNav({ onNavigate }) {
  return (
    <nav className="floating-nav" aria-label="Quick links">
      <a href="#/" onClick={(e) => onNavigate(e, [])} data-label="Home" aria-label="Home">
        <House size={20} />
      </a>
      <a href="https://github.com/everythingBlackkk" data-label="GitHub" aria-label="GitHub" target="_blank" rel="noreferrer">
        <Code2 size={20} />
      </a>
      <a href="https://www.linkedin.com/in/everythingblackkk/" data-label="LinkedIn" aria-label="LinkedIn" target="_blank" rel="noreferrer">
        <ContactRound size={20} />
      </a>
      <a href={CV_URL} data-label="My CV" aria-label="My CV" target="_blank" rel="noreferrer">
        <FileUser size={20} />
      </a>
    </nav>
  );
}

export default function App() {
  const [route, navigate] = useRouter();
  const [searchOpen, setSearchOpen] = useState(false);
  const routeKey = route.join('/');

  useEffect(() => {
    const current = route[0] === 'article' ? articles.find((item) => item.slug === route[1]) : null;
    const currentCategory = route[0] === 'category' ? categoryFromSlug(route[1]) : null;
    document.title = current
      ? `${current.title} — everythingBlackkk`
      : route[0] === 'about'
        ? 'Whoami — everythingBlackkk'
        : route[0] === 'categories'
          ? 'Categories — everythingBlackkk'
          : currentCategory
            ? `${currentCategory} — everythingBlackkk`
            : 'everythingBlackkk — Security Research & Engineering';
  }, [routeKey]);

  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen(true);
      }
      if (event.key === 'Escape') setSearchOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  let page = <Home onNavigate={navigate} />;
  if (route[0] === 'article') {
    page = (
      <Suspense
        fallback={
          <main className="article-page">
            <div className="article-grid-shell">
              <div className="article-spacer" />
              <div className="article-center-col">
                <div className="article-skeleton" style={{ paddingTop: 72 }}>
                  <span style={{ width: '50%', height: 20 }} />
                  <span style={{ width: '90%', height: 42 }} />
                  <span style={{ width: '76%' }} />
                </div>
              </div>
              <div className="article-timeline-col" />
            </div>
          </main>
        }
      >
        <ArticlePage slug={route[1]} onNavigate={navigate} />
      </Suspense>
    );
  } else if (route[0] === 'about') {
    page = <AboutPage onNavigate={navigate} />;
  } else if (route[0] === 'categories') {
    page = <CategoriesPage onNavigate={navigate} />;
  } else if (route[0] === 'category') {
    page = <CategoryPage slug={route[1]} onNavigate={navigate} />;
  } else if (route.length) {
    page = <NotFound onNavigate={navigate} />;
  }

  return (
    <>
      {!route.length && <GreenStormHero />}
      <Header openSearch={() => setSearchOpen(true)} onNavigate={navigate} />
      {page}
      <Footer onNavigate={navigate} />
      {!route.length && <DeferredWorkbench />}
      <FloatingNav onNavigate={navigate} />
      <SearchDialog open={searchOpen} onClose={() => setSearchOpen(false)} onNavigate={navigate} />
    </>
  );
}
