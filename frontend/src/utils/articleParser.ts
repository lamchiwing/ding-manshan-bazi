// 文章 Markdown 檔案的解析與驗證（純函式，不依賴 Vite，因此可以在 Node 測試中直接執行）。
// 檔案格式見 frontend/src/content/articles/_README.md。

export const ARTICLE_CATEGORIES = ['八字', '五行', '風水', '流月運程', '流年運程', '面相', '擇日'] as const;
export type ArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

export interface ArticleConversionProduct {
  serviceId: string;
  badge: string;
  title: string;
  price: string;
  ctaText: string;
}

export interface ArticleFaqItem {
  question: string;
  answer: string;
}

export type ArticleBlock =
  | { type: 'h2'; text: string }
  | { type: 'h3'; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'faq'; items: ArticleFaqItem[] };

export interface ArticleItem {
  id: string; // = 檔名（英文短名 / URL slug）
  category: ArticleCategory;
  title: string;
  readTime: string;
  summary: string;
  publishedDate: string; // 顯示用，例如 "2026.11"
  isoDate: string; // YYYY-MM-DD
  updatedDate: string; // YYYY-MM-DD
  author: string;
  seoTitle?: string;
  metaDescription?: string;
  focusKeyword?: string;
  keywords?: string[];
  image?: string;
  imageAlt?: string;
  related?: string[];
  conversionProduct: ArticleConversionProduct;
  contentParagraphs?: string[];
  blocks?: ArticleBlock[];
  faqs?: ArticleFaqItem[];
}

export interface ServiceLite {
  id: string;
  title?: string;
  price_display: string;
  isComingSoon?: boolean;
}

export interface BuiltArticle {
  item: ArticleItem;
  sortDate: string; // YYYY-MM-DD
  order: number;
  status: 'published' | 'draft';
  priceOverridden: boolean;
}

export interface BuildResult {
  article?: BuiltArticle;
  errors: string[];
  warnings: string[];
}

const SLUG_RE = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const DEFAULT_AUTHOR = '丁蔓山';
const CJK = /[\u3400-\u9fff\uff00-\uffef\u3000-\u303f]/;

function stripQuotes(v: string): string {
  const pairs: [string, string][] = [['"', '"'], ["'", "'"], ['“', '”'], ['「', '」']];
  for (const [a, b] of pairs) if (v.length >= 2 && v.startsWith(a) && v.endsWith(b)) return v.slice(1, -1).trim();
  return v;
}

/** 拆出頂端資料區（--- 之間）與內文。 */
export function parseFrontmatter(raw: string): { meta: Record<string, string>; body: string; error?: string } {
  const text = raw.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
  const lines = text.split('\n');
  if (lines[0].trim() !== '---') return { meta: {}, body: text, error: '檔案第一行必須是 ---（頂端資料區的開始）' };
  const end = lines.findIndex((l, i) => i > 0 && l.trim() === '---');
  if (end < 0) return { meta: {}, body: text, error: '找不到頂端資料區的結束線 ---' };
  const meta: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    if (!line.trim()) continue;
    const idx = line.indexOf(':');
    if (idx <= 0) return { meta, body: '', error: `頂端資料區有一行格式不對（需要「名稱: 內容」）：${line.slice(0, 40)}` };
    meta[line.slice(0, idx).trim().toLowerCase()] = stripQuotes(line.slice(idx + 1).trim());
  }
  return { meta, body: lines.slice(end + 1).join('\n') };
}

function joinLines(lines: string[]): string {
  return lines
    .map((l) => l.trim())
    .filter(Boolean)
    .reduce((acc, line) => {
      if (!acc) return line;
      const joiner = CJK.test(acc[acc.length - 1]) && CJK.test(line[0]) ? '' : ' ';
      return acc + joiner + line;
    }, '');
}

/** 內文以空行分段；同一段內換行自動接起來（中文之間不加空格）。 */
export function splitParagraphs(body: string): string[] {
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((block) => joinLines(block.split('\n')))
    .filter(Boolean);
}

function parseTableRow(line: string): string[] {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = parseTableRow(line);
  return cells.length >= 2 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

/** 將內文解析為結構化區塊（支援 ##、###、表格、FAQ 問答與一般段落）。 */
export function parseBodyBlocks(body: string): {
  blocks: ArticleBlock[];
  paragraphs: string[];
  faqs: ArticleFaqItem[];
  syntaxErrors: string[];
} {
  const rawBlocks = body
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  const blocks: ArticleBlock[] = [];
  const paragraphs: string[] = [];
  const faqs: ArticleFaqItem[] = [];
  const syntaxErrors: string[] = [];

  let currentFaqGroup: ArticleFaqItem[] = [];
  const flushFaqGroup = () => {
    if (currentFaqGroup.length > 0) {
      blocks.push({ type: 'faq', items: currentFaqGroup });
      currentFaqGroup = [];
    }
  };

  rawBlocks.forEach((rawBlock, idx) => {
    const n = idx + 1;
    const lines = rawBlock.split('\n').map((l) => l.trim()).filter(Boolean);
    if (lines.length === 0) return;

    // 單行或起頭為 ## / ###
    if (lines.length === 1 && /^##\s+/.test(lines[0])) {
      flushFaqGroup();
      const text = lines[0].replace(/^##\s+/, '').trim();
      if (/^(?:\d+\.\s*)?(?:主文|GEO|SEO|SEO\s*Title|SEO\s*網站配置)$/i.test(text)) {
        syntaxErrors.push(`第 ${n} 段含內部編輯標記「${text}」，請勿在公開文章內文保留`);
      }
      blocks.push({ type: 'h2', text });
      paragraphs.push(text);
      return;
    }
    if (lines.length === 1 && /^###\s+/.test(lines[0])) {
      flushFaqGroup();
      const text = lines[0].replace(/^###\s+/, '').trim();
      blocks.push({ type: 'h3', text });
      paragraphs.push(text);
      return;
    }

    // Markdown 表格：至少 3 行（標題、分隔線、資料）
    if (lines.length >= 3 && lines[0].includes('|') && isTableSeparator(lines[1])) {
      flushFaqGroup();
      const headers = parseTableRow(lines[0]);
      const rows = lines.slice(2).map(parseTableRow);
      blocks.push({ type: 'table', headers, rows });
      paragraphs.push(rows.map((r) => r.join('：')).join('；'));
      return;
    }

    // FAQ 區塊：問：... \n 答：...
    if (/^問[：:]/.test(lines[0])) {
      const q = lines[0].replace(/^問[：:]\s*/, '').trim();
      const ansLines = lines.slice(1);
      const a = joinLines(ansLines).replace(/^答[：:]\s*/, '').trim();
      if (q && a) {
        const item = { question: q, answer: a };
        currentFaqGroup.push(item);
        faqs.push(item);
        paragraphs.push(`問：${q} 答：${a}`);
        return;
      }
    }

    flushFaqGroup();
    const p = joinLines(lines);
    if (/^#\s/.test(p)) syntaxErrors.push(`第 ${n} 段以 # 開頭：每頁只能有一個 H1（自動由 title 產生），內文請使用 ## 或 ###`);
    if (/^>\s/.test(p)) syntaxErrors.push(`第 ${n} 段以 > 開頭：目前不支援引用語法`);
    if (/^[-*+]\s/.test(p)) syntaxErrors.push(`第 ${n} 段以項目符號開頭：目前不支援清單語法`);
    if (/^```/.test(p)) syntaxErrors.push(`第 ${n} 段含程式碼區塊語法：目前不支援`);
    if (/\*\*|__/.test(p)) syntaxErrors.push(`第 ${n} 段含粗體標記 ** 或 __：目前不支援，會原樣顯示`);
    if (/\]\(/.test(p)) syntaxErrors.push(`第 ${n} 段含連結語法 ](…)：目前不支援`);
    if (/<\/?[a-z][^>]*>/i.test(p)) syntaxErrors.push(`第 ${n} 段含 HTML 標籤：目前不支援，會原樣顯示`);

    blocks.push({ type: 'paragraph', text: p });
    paragraphs.push(p);
  });

  flushFaqGroup();
  return { blocks, paragraphs, faqs, syntaxErrors };
}

/** 保留供相容與單元測試使用。 */
export function markdownSyntaxErrors(paragraphs: string[]): string[] {
  const errs: string[] = [];
  paragraphs.forEach((p, i) => {
    const n = i + 1;
    if (/^#\s/.test(p)) errs.push(`第 ${n} 段以 # 開頭：每頁只能有一個 H1，內文請用 ## 或 ###`);
    if (/^>\s/.test(p)) errs.push(`第 ${n} 段以 > 開頭：目前不支援引用語法`);
    if (/^[-*+]\s/.test(p)) errs.push(`第 ${n} 段以項目符號開頭：目前不支援清單語法`);
    if (/^```/.test(p)) errs.push(`第 ${n} 段含程式碼區塊語法：目前不支援`);
    if (/\*\*|__/.test(p)) errs.push(`第 ${n} 段含粗體標記 ** 或 __：目前不支援，會原樣顯示`);
    if (/\]\(/.test(p)) errs.push(`第 ${n} 段含連結語法 ](…)：目前不支援`);
    if (/<\/?[a-z][^>]*>/i.test(p)) errs.push(`第 ${n} 段含 HTML 標籤：目前不支援，會原樣顯示`);
  });
  return errs;
}

export function estimateReadMinutes(paragraphs: string[]): number {
  const chars = paragraphs.join('').length;
  return Math.max(1, Math.ceil(chars / 500));
}
export const readTimeText = (m: number) => `${m} 分鐘閱讀`;

export function isValidIsoDate(s: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const d = new Date(s + 'T00:00:00Z');
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
}
export const formatPublishedDate = (iso: string) => `${iso.slice(0, 4)}.${iso.slice(5, 7)}`;

/** 服務目錄的 "HK$488" → 文章卡片慣用的 "HK$ 488" */
export const formatPriceForArticle = (priceDisplay: string) => priceDisplay.replace(/^HK\$\s*/, 'HK$ ');

function splitList(raw?: string): string[] | undefined {
  if (!raw) return undefined;
  const items = raw
    .split(/[,、，]/)
    .map((s) => s.trim())
    .filter(Boolean);
  return items.length ? items : undefined;
}

/** 把一個 .md 檔變成文章；錯誤清單為空才算有效。 */
export function buildArticle(slug: string, raw: string, services: ServiceLite[]): BuildResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  if (!SLUG_RE.test(slug)) errors.push(`檔名「${slug}」只能用小寫英文、數字和連字號，例如 four-pillars-basics`);

  const { meta, body, error } = parseFrontmatter(raw);
  if (error) return { errors: [...errors, error], warnings };

  for (const k of ['category', 'title', 'summary', 'date', 'service']) if (!meta[k]) errors.push(`缺少必填欄位：${k}`);

  const category = meta.category as ArticleCategory;
  if (meta.category && !ARTICLE_CATEGORIES.includes(category)) errors.push(`分類「${meta.category}」不在允許清單：${ARTICLE_CATEGORIES.join('、')}`);
  if (meta.date && !isValidIsoDate(meta.date)) errors.push(`date 必須是 YYYY-MM-DD 格式的有效日期，例如 2026-11-23（目前：${meta.date}）`);
  if (meta.updated && !isValidIsoDate(meta.updated)) errors.push(`updated 必須是 YYYY-MM-DD 格式的有效日期（目前：${meta.updated}）`);

  const status = (meta.status || 'published').toLowerCase();
  if (status !== 'published' && status !== 'draft') errors.push(`status 只能是 published 或 draft（目前：${meta.status}）`);

  let order = 9999;
  if (meta.order !== undefined && meta.order !== '') {
    if (!/^\d+$/.test(meta.order)) errors.push(`order 必須是整數（目前：${meta.order}）`);
    else order = Number(meta.order);
  }

  // SEO 欄位檢查（S1）
  const focusKeyword = meta.focus_keyword || undefined;
  const seoTitle = meta.seo_title || undefined;
  const metaDescription = meta.meta_description || undefined;

  if (seoTitle) {
    if (seoTitle.length > 50) errors.push(`seo_title 長度為 ${seoTitle.length} 字，建議不超過 50 字`);
    if (focusKeyword && !seoTitle.includes(focusKeyword)) {
      warnings.push(`seo_title 建議包含主關鍵字 focus_keyword「${focusKeyword}」`);
    }
  }
  if (metaDescription) {
    if (metaDescription.length < 30 || metaDescription.length > 180) {
      errors.push(`meta_description 長度為 ${metaDescription.length} 字，應控制在 30 至 180 字之間`);
    }
    if (focusKeyword && !metaDescription.includes(focusKeyword)) {
      warnings.push(`meta_description 建議包含主關鍵字 focus_keyword「${focusKeyword}」`);
    }
  }
  if (meta.image && (!meta.image_alt || meta.image_alt.length < 10)) {
    errors.push(`有設定 image 時，image_alt 必須至少 10 個字描述圖片內容`);
  }

  const { blocks, paragraphs, faqs, syntaxErrors } = parseBodyBlocks(body);
  if (paragraphs.length === 0) errors.push('內文是空的');
  errors.push(...syntaxErrors);
  if (faqs.length > 0 && faqs.length < 3) {
    warnings.push(`FAQ 目前只有 ${faqs.length} 條，建議至少 3 條以利搜尋與 AI 引用`);
  }

  const chars = paragraphs.join('').length;
  if (paragraphs.length > 0 && chars < 200) warnings.push(`內文只有 ${chars} 字，建議至少 200 字`);

  let minutes: number;
  if (meta.read_time !== undefined && meta.read_time !== '') {
    if (!/^\d+$/.test(meta.read_time) || Number(meta.read_time) < 1 || Number(meta.read_time) > 60) {
      errors.push(`read_time 必須是 1 至 60 的整數分鐘（目前：${meta.read_time}）`);
      minutes = 1;
    } else minutes = Number(meta.read_time);
  } else minutes = estimateReadMinutes(paragraphs);

  const svc = services.find((s) => s.id === meta.service);
  if (meta.service && !svc) errors.push(`service「${meta.service}」不在服務目錄（frontend/src/data/services.ts）`);
  if (svc?.isComingSoon) errors.push(`service「${meta.service}」是「即將登場」，不能作為文章的購買連結`);

  let price = '';
  let priceOverridden = false;
  if (svc) {
    const catalogPrice = formatPriceForArticle(svc.price_display);
    if (meta.price_override) {
      price = meta.price_override;
      priceOverridden = true;
      if (price !== catalogPrice) warnings.push(`price_override「${price}」與服務目錄價錢「${catalogPrice}」不同，請確認是否有意`);
    } else price = catalogPrice;
  }

  if (errors.length) return { errors, warnings };

  const item: ArticleItem = {
    id: slug,
    category,
    title: meta.title,
    readTime: readTimeText(minutes),
    summary: meta.summary,
    publishedDate: formatPublishedDate(meta.date),
    isoDate: meta.date,
    updatedDate: meta.updated || meta.date,
    author: meta.author || DEFAULT_AUTHOR,
    seoTitle,
    metaDescription,
    focusKeyword,
    keywords: splitList(meta.keywords),
    image: meta.image || undefined,
    imageAlt: meta.image_alt || undefined,
    related: splitList(meta.related),
    conversionProduct: {
      serviceId: meta.service,
      badge: meta.badge || '延伸閱讀',
      title: meta.product_title || svc?.title || meta.service,
      price,
      ctaText: meta.cta || '了解更多',
    },
    contentParagraphs: paragraphs,
    blocks,
    faqs: faqs.length ? faqs : undefined,
  };
  return { article: { item, sortDate: meta.date, order, status: status as 'published' | 'draft', priceOverridden }, errors, warnings };
}

export interface CollectResult {
  published: ArticleItem[];
  all: BuiltArticle[];
  problems: { file: string; errors: string[]; warnings: string[] }[];
}

/** files：{ 路徑: 檔案內容 }。以 _ 開頭的檔案（說明、範本）會被略過。 */
export function collectArticles(files: Record<string, string>, services: ServiceLite[]): CollectResult {
  const all: BuiltArticle[] = [];
  const problems: CollectResult['problems'] = [];
  for (const [path, raw] of Object.entries(files)) {
    const file = path.split('/').pop() || path;
    if (file.startsWith('_') || !file.endsWith('.md')) continue;
    const slug = file.replace(/\.md$/, '');
    const r = buildArticle(slug, raw, services);
    if (r.errors.length || r.warnings.length) problems.push({ file, errors: r.errors, warnings: r.warnings });
    if (r.article) all.push(r.article);
  }

  // 檢查 related 關聯文章是否存在
  const validSlugs = new Set(all.map((a) => a.item.id));
  for (const built of all) {
    const rel = built.item.related || [];
    const missing = rel.filter((s) => !validSlugs.has(s));
    if (missing.length > 0) {
      problems.push({
        file: `${built.item.id}.md`,
        errors: [`related 指向的文章不存在：${missing.join(', ')}`],
        warnings: [],
      });
    }
  }

  const published = all
    .filter((a) => a.status === 'published')
    .sort((a, b) => b.sortDate.localeCompare(a.sortDate) || a.order - b.order || a.item.id.localeCompare(b.item.id))
    .map((a) => a.item);
  return { published, all, problems };
}

/** 目前有已發佈文章的分類，依固定順序排列（按鈕只顯示有文章的分類）。 */
export function categoriesInUse(articles: ArticleItem[]): ArticleCategory[] {
  return ARTICLE_CATEGORIES.filter((c) => articles.some((a) => a.category === c));
}

function hashSlug(slug: string): number {
  let h = 0;
  for (let i = 0; i < slug.length; i += 1) {
    h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  }
  return h;
}

/** 為每篇文章選出 3 篇不同的推薦文章（先取 related，再依文章 slug 雜湊輪替挑選同類與跨類文章）。 */
export function getRecommendedArticles(
  current: ArticleItem,
  allArticles: ArticleItem[],
  count = 3,
): ArticleItem[] {
  const others = allArticles.filter((a) => a.id !== current.id);
  if (others.length <= count) return others;

  const picked: ArticleItem[] = [];
  const usedIds = new Set<string>();
  const add = (item?: ArticleItem) => {
    if (item && item.id !== current.id && !usedIds.has(item.id) && picked.length < count) {
      usedIds.add(item.id);
      picked.push(item);
    }
  };

  for (const relSlug of current.related || []) {
    add(others.find((a) => a.id === relSlug));
  }

  const seed = hashSlug(current.id);
  const sameCategory = others.filter((a) => a.category === current.category && !usedIds.has(a.id));
  const diffCategory = others.filter((a) => a.category !== current.category && !usedIds.has(a.id));

  // 先從同分類輪替挑選（最多保留 1 個名額給跨分類文章以增加多元性）
  const sameLimit = diffCategory.length > 0 ? Math.max(0, count - 1) : count;
  for (let i = 0; i < sameCategory.length && picked.length < sameLimit; i += 1) {
    add(sameCategory[(seed + i * 3) % sameCategory.length]);
  }

  // 再從其他分類輪替補齊
  for (let i = 0; i < diffCategory.length && picked.length < count; i += 1) {
    add(diffCategory[(seed + i * 5) % diffCategory.length]);
  }

  // 若仍不足，從剩餘文章補齊
  for (let i = 0; i < others.length && picked.length < count; i += 1) {
    add(others[(seed + i) % others.length]);
  }

  return picked;
}
