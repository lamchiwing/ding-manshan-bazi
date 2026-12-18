// 文章檢查測試。執行（在 repo 根目錄，Node 22+）：
//   node --experimental-strip-types --test tests/articles/articles.test.mjs
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const dir = path.join(root, 'frontend/src/content/articles');
const P = await import(path.join(root, 'frontend/src/utils/articleParser.ts'));
const { BOOKING_SERVICES, SIDEBAR_PRICE_LIST } = await import(path.join(root, 'frontend/src/data/services.ts'));
const SERVICES = [...BOOKING_SERVICES, ...SIDEBAR_PRICE_LIST];

const files = Object.fromEntries(readdirSync(dir).filter((f) => f.endsWith('.md')).map((f) => [f, readFileSync(path.join(dir, f), 'utf8')]));

// ======== 實際文章檔案（嚴格檢查）========
test('所有文章檔案格式正確（錯誤會列出檔名與原因）', () => {
  const { problems, all } = P.collectArticles(files, SERVICES);
  const bad = problems.filter((p) => p.errors.length).map((p) => `${p.file}:\n   - ${p.errors.join('\n   - ')}`);
  assert.equal(bad.length, 0, `\n${bad.join('\n')}`);
  assert.ok(all.length >= 1, '至少要有一篇文章');
});
test('文章標題不重複', () => {
  const { all } = P.collectArticles(files, SERVICES);
  const titles = all.map((a) => a.item.title);
  assert.equal(new Set(titles).size, titles.length);
});
test('提醒：使用 price_override 的文章（不算失敗，請確認價錢）', () => {
  const { problems } = P.collectArticles(files, SERVICES);
  for (const p of problems) for (const w of p.warnings) console.log(`  ⚠ ${p.file}: ${w}`);
});

// ======== 解析規則（單元測試）========
const svcLite = [
  { id: 'srv-love-3yr', title: '姻緣導航', price_display: 'HK$188' },
  { id: 'srv-soon', title: '未開放', price_display: 'HK$688', isComingSoon: true },
];
const good = (extra = '', body = '段落內容。'.repeat(40)) =>
  `---\ncategory: 八字\ntitle: 標題：有冒號\nsummary: 摘要\ndate: 2026-12-01\nservice: srv-love-3yr\n${extra}---\n\n${body}\n`;

test('標題內含冒號、CRLF 換行、BOM 都能正確解析', () => {
  const raw = '\uFEFF' + good().replace(/\n/g, '\r\n');
  const r = P.buildArticle('a-b', raw, svcLite);
  assert.deepEqual(r.errors, []);
  assert.equal(r.article.item.title, '標題：有冒號');
});
test('價錢自動來自服務目錄並使用文章慣用格式 "HK$ 188"', () => {
  assert.equal(P.buildArticle('x', good(), svcLite).article.item.conversionProduct.price, 'HK$ 188');
});
test('price_override 會取代目錄價錢，且給出提醒', () => {
  const r = P.buildArticle('x', good('price_override: HK$ 99 起\n'), svcLite);
  assert.equal(r.article.item.conversionProduct.price, 'HK$ 99 起');
  assert.ok(r.warnings.some((w) => w.includes('price_override')));
});
test('預設值：作者、小標、按鈕文字、閱讀時間', () => {
  const it = P.buildArticle('x', good(), svcLite).article.item;
  assert.equal(it.author, '丁蔓山'); assert.equal(it.conversionProduct.badge, '延伸閱讀');
  assert.equal(it.conversionProduct.ctaText, '了解更多'); assert.equal(it.conversionProduct.title, '姻緣導航');
  assert.match(it.readTime, /^\d+ 分鐘閱讀$/);
});
test('日期顯示為 YYYY.MM', () => {
  assert.equal(P.buildArticle('x', good(), svcLite).article.item.publishedDate, '2026.12');
});
test('分段：空行分段；同段換行接起來（中文不加空格）', () => {
  assert.deepEqual(P.splitParagraphs('第一行\n接著第二行\n\n新的一段'), ['第一行接著第二行', '新的一段']);
  assert.deepEqual(P.splitParagraphs('hello\nworld'), ['hello world']);
});
test('錯誤：缺必填欄位、分類不存在、日期無效、服務不存在、服務即將登場、檔名不合規則', () => {
  const cases = [
    [good().replace('summary: 摘要\n', ''), '缺少必填欄位：summary'],
    [good().replace('category: 八字', 'category: 占星'), '不在允許清單'],
    [good().replace('2026-12-01', '2026-13-45'), 'YYYY-MM-DD'],
    [good().replace('srv-love-3yr', 'srv-nope'), '不在服務目錄'],
    [good().replace('srv-love-3yr', 'srv-soon'), '即將登場'],
  ];
  for (const [raw, msg] of cases) assert.ok(P.buildArticle('ok-slug', raw, svcLite).errors.some((e) => e.includes(msg)), msg);
  assert.ok(P.buildArticle('Bad Name', good(), svcLite).errors.some((e) => e.includes('檔名')));
});
test('錯誤：Markdown 語法會原樣顯示，所以擋下', () => {
  for (const body of ['# 標題\n\n內文', '這是**粗體**字', '- 項目', '> 引用', '看[連結](http://x)', '含<b>標籤</b>']) {
    assert.ok(P.buildArticle('x', good('', body), svcLite).errors.length > 0, body);
  }
});
test('錯誤：沒有頂端資料區、格式不對的欄位行、空內文', () => {
  assert.ok(P.buildArticle('x', '只有內文', svcLite).errors.length > 0);
  assert.ok(P.buildArticle('x', good('這一行沒有冒號\n'), svcLite).errors.length > 0);
  assert.ok(P.buildArticle('x', good('', ''), svcLite).errors.includes('內文是空的'));
});
test('草稿不會發佈；底線開頭的檔案被略過', () => {
  const r = P.collectArticles({ 'a.md': good('status: draft\n'), 'b.md': good(), '_README.md': '不是文章' }, svcLite);
  assert.deepEqual(r.published.map((a) => a.id), ['b']);
});
test('排序：日期新到舊，同日依 order，再依檔名', () => {
  const mk = (d, o) => good(`order: ${o}\n`).replace('2026-12-01', d);
  const r = P.collectArticles({ 'c.md': mk('2026-10-01', 1), 'a.md': mk('2026-12-01', 2), 'b.md': mk('2026-12-01', 1) }, svcLite);
  assert.deepEqual(r.published.map((a) => a.id), ['b', 'a', 'c']);
});
test('分類按鈕只顯示有文章的分類，依固定順序', () => {
  const mk = (cat) => good().replace('category: 八字', `category: ${cat}`);
  const r = P.collectArticles({ 'a.md': mk('擇日'), 'b.md': mk('八字') }, svcLite);
  assert.deepEqual(P.categoriesInUse(r.published), ['八字', '擇日']);
});
test('S1：支援 ##、### 小標題、表格、FAQ 與 SEO 欄位驗證', () => {
  const body = [
    '## 標題二',
    '### 標題三',
    '| 甲 | 乙 |\n| --- | --- |\n| 1 | 2 |',
    '問：問題一？\n答：回答一。',
    '段落內容。'.repeat(40),
  ].join('\n\n');
  const extra = 'focus_keyword: 八字\nseo_title: 八字測試標題｜丁蔓山命理誌\nmeta_description: 這是一段包含八字關鍵字而且長度超過四十字的測試用頁面描述內容，用來確認檢查規則運作正常。\n';
  const r = P.buildArticle('s1-test', good(extra, body), svcLite);
  assert.deepEqual(r.errors, []);
  assert.ok(r.article.item.blocks.some((b) => b.type === 'h2'));
  assert.ok(r.article.item.blocks.some((b) => b.type === 'h3'));
  assert.ok(r.article.item.blocks.some((b) => b.type === 'table'));
  assert.ok(r.article.item.blocks.some((b) => b.type === 'faq'));
});
test('S1：seo_title 過長或 image_alt 太短會報錯', () => {
  const r = P.buildArticle('bad-seo', good('focus_keyword: 八字\nseo_title: ' + '太長'.repeat(30) + '\nimage: a.webp\nimage_alt: 太短\n'), svcLite);
  assert.ok(r.errors.some((e) => e.includes('seo_title')));
  assert.ok(r.errors.some((e) => e.includes('image_alt')));
});
