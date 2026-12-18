/// <reference types="vite/client" />
// 命理誌文章：每篇文章是 frontend/src/content/articles/ 底下的一個 Markdown 檔。
// 新增文章只要新增一個 .md 檔，這個檔案不用改。格式說明見 content/articles/_README.md。
// 網站執行時遇到格式有問題的文章會略過並在主控台警告（不會讓整個網站壞掉）；
// 嚴格檢查由 tests/articles/articles.test.mjs 在 GitHub 自動測試中執行。
import { BOOKING_SERVICES, SIDEBAR_PRICE_LIST } from './services';
import { collectArticles, categoriesInUse, getRecommendedArticles, ARTICLE_CATEGORIES } from '../utils/articleParser';
import type { ArticleItem, ArticleCategory, ArticleConversionProduct } from '../utils/articleParser';

export type { ArticleItem, ArticleCategory, ArticleConversionProduct };
export type LibraryArticle = ArticleItem;
export { ARTICLE_CATEGORIES, getRecommendedArticles };

const files = import.meta.glob('../content/articles/*.md', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

const { published, problems } = collectArticles(files, [...BOOKING_SERVICES, ...SIDEBAR_PRICE_LIST]);

for (const p of problems) {
  if (p.errors.length) console.warn(`[文章] ${p.file} 已略過：\n - ${p.errors.join('\n - ')}`);
}

export const ARTICLES_DATA: ArticleItem[] = published;

/** 有已發佈文章的分類（依固定順序），供篩選按鈕使用。 */
export const getArticleCategories = (): ArticleCategory[] => categoriesInUse(ARTICLES_DATA);
