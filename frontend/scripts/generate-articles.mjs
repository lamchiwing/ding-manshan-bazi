// 建置後靜態文章網頁與 sitemap.xml 生成器（適用於 Node 18 / 20 / 22，不依賴 --experimental-strip-types）
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import ts from 'typescript';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const frontendDir = path.resolve(__dirname, '..');
const distDir = path.join(frontendDir, 'dist');
const articlesContentDir = path.join(frontendDir, 'src', 'content', 'articles');
const cacheDir = path.join(frontendDir, 'node_modules', '.cache', 'article-gen');

const BASE_URL = 'https://www.tingmanshan.com';

function loadTsModule(tsPath, outName) {
  fs.mkdirSync(cacheDir, { recursive: true });
  const source = fs.readFileSync(tsPath, 'utf8');
  const transpiled = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ES2022,
    },
  });
  const outPath = path.join(cacheDir, `${outName}.mjs`);
  fs.writeFileSync(outPath, transpiled.outputText, 'utf8');
  return import(pathToFileURL(outPath).href);
}

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function renderBlocksHtml(blocks = []) {
  return blocks
    .map((b) => {
      if (b.type === 'h2') {
        return `<h2>${escapeHtml(b.text)}</h2>`;
      }
      if (b.type === 'h3') {
        return `<h3>${escapeHtml(b.text)}</h3>`;
      }
      if (b.type === 'table') {
        const ths = b.headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
        const trs = b.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
          .join('');
        return `<div class="table-wrap"><table><thead><tr>${ths}</tr></thead><tbody>${trs}</tbody></table></div>`;
      }
      if (b.type === 'faq') {
        const items = b.items
          .map(
            (it) =>
              `<div class="faq-item"><div class="faq-q">問：${escapeHtml(it.question)}</div><div class="faq-a">答：${escapeHtml(it.answer)}</div></div>`,
          )
          .join('');
        return `<div class="faq-list">${items}</div>`;
      }
      return `<p>${escapeHtml(b.text)}</p>`;
    })
    .join('\n');
}

function renderArticlePage(article, allArticles, getRecommendedArticles) {
  const canonicalUrl = `${BASE_URL}/articles/${article.id}`;
  const pageTitle = article.seoTitle || `${article.title}｜丁蔓山命理誌`;
  const metaDesc = article.metaDescription || article.summary;
  const ogImage = article.image
    ? article.image.startsWith('http')
      ? article.image
      : `${BASE_URL}/images/articles/${article.image}`
    : `${BASE_URL}/ai_card_img.jpg`;

  const relatedItems = getRecommendedArticles(article, allArticles, 3);

  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Article',
        headline: article.title,
        description: metaDesc,
        datePublished: article.isoDate,
        dateModified: article.updatedDate || article.isoDate,
        author: {
          '@type': 'Person',
          name: article.author || '丁蔓山',
        },
        publisher: {
          '@type': 'Organization',
          name: '丁蔓山｜命理誌',
          url: `${BASE_URL}/`,
        },
        mainEntityOfPage: canonicalUrl,
        image: ogImage,
        inLanguage: 'zh-HK',
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: '首頁', item: `${BASE_URL}/` },
          { '@type': 'ListItem', position: 2, name: '命理誌', item: `${BASE_URL}/?page=articles` },
          { '@type': 'ListItem', position: 3, name: article.title, item: canonicalUrl },
        ],
      },
    ],
  };

  const blocksHtml = renderBlocksHtml(article.blocks || []);
  const relatedHtml = relatedItems.length
    ? `<section class="related">
        <h2>延伸閱讀</h2>
        <div class="related-grid">
          ${relatedItems
            .map(
              (rel) => `<a class="related-card" href="/articles/${escapeHtml(rel.id)}">
                <span class="tag">${escapeHtml(rel.category)}</span>
                <div class="related-title">${escapeHtml(rel.title)}</div>
                <div class="related-summary">${escapeHtml(rel.summary)}</div>
              </a>`,
            )
            .join('')}
        </div>
      </section>`
    : '';

  const imageHtml = article.image
    ? `<figure class="hero-fig"><img src="${escapeHtml(
        article.image.startsWith('http') || article.image.startsWith('/') ? article.image : `/images/articles/${article.image}`,
      )}" alt="${escapeHtml(article.imageAlt || article.title)}" loading="eager" /></figure>`
    : '';

  return `<!doctype html>
<html lang="zh-HK">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDesc)}" />
  ${article.keywords?.length ? `<meta name="keywords" content="${escapeHtml(article.keywords.join(', '))}" />` : ''}
  <meta name="author" content="${escapeHtml(article.author)}" />
  <meta name="robots" content="index, follow, max-image-preview:large" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <meta property="og:type" content="article" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:site_name" content="丁蔓山｜命理誌" />
  <meta property="og:title" content="${escapeHtml(pageTitle)}" />
  <meta property="og:description" content="${escapeHtml(metaDesc)}" />
  <meta property="og:image" content="${escapeHtml(ogImage)}" />
  <meta property="og:locale" content="zh_HK" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}" />
  <meta name="twitter:description" content="${escapeHtml(metaDesc)}" />
  <meta name="twitter:image" content="${escapeHtml(ogImage)}" />
  <script type="application/ld+json">${JSON.stringify(jsonLd)}</script>
  <style>
    :root { color-scheme: dark; }
    * { box-sizing: border-box; }
    body { margin: 0; font-family: "Noto Serif TC", "PingFang HK", "Microsoft JhengHei", serif; background: #121315; color: #F4EFEA; line-height: 1.85; }
    a { color: #D97706; text-decoration: none; }
    a:hover { text-decoration: underline; }
    .topbar { border-bottom: 1px solid rgba(30,58,95,.45); background: #16181A; font-family: sans-serif; }
    .topbar-inner { max-width: 960px; margin: 0 auto; padding: 14px 20px; display: flex; justify-content: space-between; align-items: center; font-size: 13px; }
    .brand { font-size: 18px; font-weight: 700; letter-spacing: .12em; color: #F4EFEA; }
    .brand span { color: #D97706; }
    .container { max-width: 820px; margin: 0 auto; padding: 36px 20px 72px; }
    .breadcrumb { font-size: 12px; color: #A4B3C6; margin-bottom: 20px; font-family: sans-serif; }
    .tag { display: inline-block; padding: 3px 10px; border-radius: 999px; background: rgba(217,119,6,.15); border: 1px solid rgba(217,119,6,.4); color: #D97706; font-size: 12px; font-family: sans-serif; font-weight: 600; }
    h1 { font-size: clamp(24px, 4vw, 34px); line-height: 1.35; margin: 14px 0 12px; color: #F4EFEA; }
    .meta { font-size: 12px; color: #A4B3C6; font-family: monospace; padding-bottom: 20px; border-bottom: 1px solid rgba(30,58,95,.45); margin-bottom: 24px; }
    .summary { background: #181B1F; border-left: 3px solid #D97706; padding: 16px 18px; border-radius: 8px; color: #E2E8F0; margin-bottom: 28px; font-size: 15px; }
    .hero-fig { margin: 0 0 28px; }
    .hero-fig img { width: 100%; height: auto; border-radius: 12px; border: 1px solid rgba(30,58,95,.5); display: block; }
    h2 { font-size: 22px; color: #F4EFEA; margin: 36px 0 14px; padding-bottom: 8px; border-bottom: 1px solid rgba(30,58,95,.4); }
    h3 { font-size: 17px; color: #D97706; margin: 22px 0 10px; }
    p { margin: 0 0 16px; color: #CBD5E1; font-size: 16px; text-align: justify; }
    .table-wrap { overflow-x: auto; margin: 22px 0; }
    table { width: 100%; border-collapse: collapse; font-size: 14px; background: #181A1D; border: 1px solid rgba(30,58,95,.5); border-radius: 8px; overflow: hidden; }
    th, td { padding: 10px 14px; border-bottom: 1px solid rgba(30,58,95,.35); text-align: left; }
    th { background: #1E232A; color: #D97706; font-weight: 700; }
    .faq-list { display: grid; gap: 12px; margin: 18px 0 28px; }
    .faq-item { background: #181A1D; border: 1px solid rgba(30,58,95,.45); border-radius: 10px; padding: 14px 16px; }
    .faq-q { font-weight: 700; color: #F4EFEA; margin-bottom: 6px; font-size: 15px; }
    .faq-a { color: #CBD5E1; font-size: 14px; }
    .cta-box { margin-top: 36px; padding: 20px; border-radius: 14px; background: linear-gradient(135deg, #1E232A, #16191D); border: 1px solid rgba(217,119,6,.45); display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 14px; }
    .cta-btn { display: inline-block; padding: 10px 18px; border-radius: 8px; background: #D97706; color: #121315; font-weight: 700; font-size: 14px; font-family: sans-serif; }
    .cta-btn:hover { background: #B45309; text-decoration: none; }
    .related { margin-top: 44px; }
    .related-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
    .related-card { display: block; background: #181A1D; border: 1px solid rgba(30,58,95,.45); border-radius: 10px; padding: 14px; color: inherit; }
    .related-card:hover { border-color: #D97706; text-decoration: none; }
    .related-title { font-weight: 700; color: #F4EFEA; margin: 8px 0 6px; font-size: 15px; }
    .related-summary { font-size: 12px; color: #A4B3C6; line-height: 1.6; }
    .footer { border-top: 1px solid rgba(30,58,95,.4); text-align: center; padding: 24px 20px; font-size: 12px; color: #8A99AD; font-family: sans-serif; }
  </style>
</head>
<body>
  <header class="topbar">
    <div class="topbar-inner">
      <a href="/" class="brand"><span>丁｜</span>蔓山 命理誌</a>
      <nav style="display:flex;gap:16px;">
        <a href="/">主頁</a>
        <a href="/?page=articles">命理誌</a>
        <a href="/?page=online">A.I. 算命</a>
        <a href="/?page=booking">預約丁蔓山</a>
      </nav>
    </div>
  </header>

  <main class="container">
    <nav class="breadcrumb" aria-label="Breadcrumb">
      <a href="/">首頁</a> / <a href="/?page=articles">命理誌</a> / <span>${escapeHtml(article.category)}</span>
    </nav>

    <article>
      <span class="tag">${escapeHtml(article.category)}</span>
      <h1>${escapeHtml(article.title)}</h1>
      <div class="meta">
        作者：${escapeHtml(article.author)} · 發布：${escapeHtml(article.isoDate)}${
          article.updatedDate && article.updatedDate !== article.isoDate ? ` · 更新：${escapeHtml(article.updatedDate)}` : ''
        } · ${escapeHtml(article.readTime)}
      </div>

      <div class="summary">${escapeHtml(article.summary)}</div>
      ${imageHtml}
      ${blocksHtml}

      <div class="cta-box">
        <div>
          <div style="font-size:11px;color:#D97706;font-family:monospace;">${escapeHtml(article.conversionProduct.badge)}</div>
          <div style="font-size:16px;font-weight:700;color:#F4EFEA;">${escapeHtml(article.conversionProduct.title)}</div>
        </div>
        <a class="cta-btn" href="/?page=online">${escapeHtml(article.conversionProduct.ctaText)} (${escapeHtml(article.conversionProduct.price)})</a>
      </div>
    </article>

    ${relatedHtml}
  </main>

  <footer class="footer">
    © ${new Date().getFullYear()} 丁蔓山｜命理誌 (tingmanshan.com) · <a href="/?page=articles">返回命理誌目錄</a>
  </footer>
</body>
</html>`;
}

function buildSitemapXml(articles) {
  const today = new Date().toISOString().slice(0, 10);
  const staticUrls = [
    { loc: `${BASE_URL}/`, lastmod: today, changefreq: 'daily', priority: '1.0' },
    { loc: `${BASE_URL}/?page=articles`, lastmod: today, changefreq: 'daily', priority: '0.9' },
    { loc: `${BASE_URL}/?page=online`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
    { loc: `${BASE_URL}/?page=booking`, lastmod: today, changefreq: 'weekly', priority: '0.9' },
    { loc: `${BASE_URL}/?page=privacy`, lastmod: '2026-09-18', changefreq: 'monthly', priority: '0.7' },
    { loc: `${BASE_URL}/?page=terms`, lastmod: '2026-09-18', changefreq: 'monthly', priority: '0.7' },
    { loc: `${BASE_URL}/?page=contact`, lastmod: '2026-09-18', changefreq: 'monthly', priority: '0.8' },
  ];

  const articleUrls = articles.map((a) => ({
    loc: `${BASE_URL}/articles/${a.id}`,
    lastmod: a.updatedDate || a.isoDate || today,
    changefreq: 'monthly',
    priority: '0.85',
  }));

  const entries = [...staticUrls, ...articleUrls]
    .map(
      (u) => `  <url>
    <loc>${escapeHtml(u.loc)}</loc>
    <lastmod>${escapeHtml(u.lastmod)}</lastmod>
    <changefreq>${u.changefreq}</changefreq>
    <priority>${u.priority}</priority>
  </url>`,
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}

async function main() {
  if (!fs.existsSync(distDir)) {
    console.error('[generate-articles] dist/ not found; run vite build first.');
    process.exit(1);
  }

  const parserMod = await loadTsModule(path.join(frontendDir, 'src', 'utils', 'articleParser.ts'), 'articleParser');
  const servicesMod = await loadTsModule(path.join(frontendDir, 'src', 'data', 'services.ts'), 'services');

  const mdFiles = Object.fromEntries(
    fs
      .readdirSync(articlesContentDir)
      .filter((f) => f.endsWith('.md'))
      .map((f) => [f, fs.readFileSync(path.join(articlesContentDir, f), 'utf8')]),
  );

  const services = [...servicesMod.BOOKING_SERVICES, ...servicesMod.SIDEBAR_PRICE_LIST];
  const { published } = parserMod.collectArticles(mdFiles, services);

  const articlesOutDir = path.join(distDir, 'articles');
  fs.mkdirSync(articlesOutDir, { recursive: true });

  for (const article of published) {
    const slugDir = path.join(articlesOutDir, article.id);
    fs.mkdirSync(slugDir, { recursive: true });
    fs.writeFileSync(path.join(slugDir, 'index.html'), renderArticlePage(article, published, parserMod.getRecommendedArticles), 'utf8');
  }

  const sitemapXml = buildSitemapXml(published);
  fs.writeFileSync(path.join(distDir, 'sitemap.xml'), sitemapXml, 'utf8');

  console.log(`[generate-articles] Generated ${published.length} static article pages in dist/articles/ and updated dist/sitemap.xml.`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
