import React, { useState } from 'react';
import { ARTICLES_DATA, ArticleItem, getRecommendedArticles } from '../data/articles';
import { ArticleBodyRenderer } from './ArticleBodyRenderer';
import {
  ArrowLeft,
  BookOpen,
  ExternalLink,
  Clock,
  CheckCircle,
  Youtube,
  GraduationCap,
  Share2,
} from 'lucide-react';

export type ArticleCategory = '八字' | '風水' | '面相' | '五行' | '擇日' | '流月' | '流年';

interface ArticlesHubPageProps {
  onNavigateHome: () => void;
  onSelectServiceById?: (serviceId: string) => void;
}

const TOPIC_OPTIONS: ArticleCategory[] = ['八字', '風水', '面相', '五行', '擇日', '流月'];

const matchesCategory = (articleCategory: string, targetKey: ArticleCategory): boolean => {
  if (targetKey === '流月') {
    return articleCategory === '流月' || articleCategory === '流月運程';
  }
  return articleCategory === targetKey;
};

export const ArticlesHubPage: React.FC<ArticlesHubPageProps> = ({
  onNavigateHome,
  onSelectServiceById,
}) => {
  const [selectedFilter, setSelectedFilter] = useState<'全部' | ArticleCategory>('全部');
  const [readingArticle, setReadingArticle] = useState<ArticleItem | null>(null);

  // 訂閱表格狀態 (Inline Form, 絕非 Pop-up)
  const [subName, setSubName] = useState('');
  const [subEmail, setSubEmail] = useState('');
  const [selectedTopics, setSelectedTopics] = useState<string[]>([...TOPIC_OPTIONS]);
  const [isSubscribed, setIsSubscribed] = useState(() => {
    try {
      return !!localStorage.getItem('newsletter_subscribed_email');
    } catch {
      return false;
    }
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [emailSentStatus, setEmailSentStatus] = useState<boolean | null>(null);
  const [subError, setSubError] = useState('');

  const handleToggleTopic = (topic: string) => {
    if (selectedTopics.includes(topic)) {
      if (selectedTopics.length > 1) {
        setSelectedTopics(selectedTopics.filter(t => t !== topic));
      }
    } else {
      setSelectedTopics([...selectedTopics, topic]);
    }
  };

  const handleSubscribeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subEmail || !subEmail.includes('@')) {
      setSubError('請輸入正確的電子郵件地址');
      return;
    }
    setSubError('');
    setIsSubmitting(true);

    const matchingArticles = ARTICLES_DATA.filter((a) =>
      selectedTopics.some((t) => matchesCategory(a.category, t as ArticleCategory)),
    );
    const recommendedArticles = (matchingArticles.length > 0 ? matchingArticles : ARTICLES_DATA)
      .slice(0, 3)
      .map((a) => ({
        id: a.id,
        category: a.category,
        title: a.title,
        summary: a.summary,
      }));

    try {
      const res = await fetch('/api/v1/newsletter/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: subName,
          email: subEmail,
          topics: selectedTopics,
          recommendedArticles,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setSubError(data.message || '訂閱送出失敗，請稍後再試');
        setIsSubmitting(false);
        return;
      }
      setEmailSentStatus(Boolean(data.emailSent));
    } catch {
      setEmailSentStatus(false);
    }

    try {
      localStorage.setItem('newsletter_subscribed_email', subEmail);
      localStorage.setItem('newsletter_subscribed_name', subName);
      localStorage.setItem('newsletter_subscribed_topics', JSON.stringify(selectedTopics));
    } catch {
      // ignore
    }
    setIsSubmitting(false);
    setIsSubscribed(true);
  };

  const filteredArticles =
    selectedFilter === '全部'
      ? ARTICLES_DATA
      : ARTICLES_DATA.filter(a => matchesCategory(a.category, selectedFilter));

  const handleOpenArticle = (article: ArticleItem) => {
    setReadingArticle(article);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (readingArticle) {
    return (
      <div className="w-full min-h-screen bg-[#121315] text-[#F4EFEA] font-sans pb-24">
        <div className="border-b border-[#1E3A5F]/40 bg-[#16181A]/95 sticky top-16 z-30 backdrop-blur">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 h-12 flex items-center justify-between text-xs">
            <button
              onClick={() => setReadingArticle(null)}
              className="flex items-center space-x-1.5 text-[#D97706] hover:text-[#F4EFEA] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>返回文章列表</span>
            </button>
            <div className="text-[#A4B3C6] font-serif">
              <button onClick={onNavigateHome} className="hover:text-[#F4EFEA] cursor-pointer">首頁</button>
              <span className="mx-1">/</span>
              <button onClick={() => setReadingArticle(null)} className="hover:text-[#F4EFEA] cursor-pointer">命理誌</button>
              <span className="mx-1">/</span>
              <span className="text-[#F4EFEA]">{readingArticle.category}</span>
            </div>
          </div>
        </div>

        <article className="max-w-3xl mx-auto px-4 sm:px-6 pt-10 space-y-6">
          <div className="space-y-3 border-b border-[#1E3A5F]/40 pb-6">
            <span className="inline-block px-3 py-1 rounded-full bg-[#D97706]/15 border border-[#D97706]/40 text-[#D97706] text-xs font-serif font-bold">
              {readingArticle.category} · 命理誌
            </span>
            <h1 className="text-2xl sm:text-3xl font-serif font-bold text-[#F4EFEA] leading-snug">
              {readingArticle.title}
            </h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#A4B3C6] font-mono">
              <span>作者：{readingArticle.author}</span>
              <span>•</span>
              <span>發布：{readingArticle.publishedDate}</span>
              <span>•</span>
              <span>{readingArticle.readTime}</span>
            </div>
          </div>

          <p className="font-medium text-xs sm:text-sm text-[#F4EFEA] bg-[#181B1F] p-4 rounded-xl border-l-4 border-[#D97706] font-serif leading-relaxed">
            {readingArticle.summary}
          </p>

          {readingArticle.image && (
            <figure className="rounded-xl overflow-hidden border border-[#1E3A5F]/40">
              <img
                src={readingArticle.image.startsWith('http') || readingArticle.image.startsWith('/') ? readingArticle.image : `/images/articles/${readingArticle.image}`}
                alt={readingArticle.imageAlt || readingArticle.title}
                className="w-full h-auto object-cover"
              />
            </figure>
          )}

          <div className="py-2">
            <ArticleBodyRenderer
              blocks={readingArticle.blocks}
              contentParagraphs={readingArticle.contentParagraphs}
            />
          </div>

          <div className="pt-2 border-t border-[#1E3A5F]/40 flex flex-wrap items-center justify-between gap-3">
            <a
              href={`/articles/${readingArticle.id}`}
              className="inline-flex items-center space-x-1.5 text-xs font-mono text-[#D97706] hover:underline"
            >
              <span>獨立文章網址 (/articles/{readingArticle.id})</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
            <button
              type="button"
              onClick={() => setReadingArticle(null)}
              className="text-xs text-[#A4B3C6] hover:text-[#F4EFEA] underline cursor-pointer"
            >
              ← 返回文章列表
            </button>
          </div>

          {readingArticle.conversionProduct && (
            <div className="p-5 rounded-xl bg-gradient-to-r from-[#1E232A] to-[#16191D] border border-[#D97706]/40 flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-0.5 text-center sm:text-left">
                <span className="text-[10px] font-mono text-[#D97706]">{readingArticle.conversionProduct.badge}</span>
                <div className="text-sm font-serif font-bold text-[#F4EFEA]">
                  {readingArticle.conversionProduct.title}
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const sid = readingArticle.conversionProduct.serviceId;
                  setReadingArticle(null);
                  if (onSelectServiceById) {
                    onSelectServiceById(sid);
                  } else {
                    onNavigateHome();
                  }
                }}
                className="px-5 py-2.5 rounded-lg bg-[#D97706] hover:bg-[#B45309] text-[#121315] font-serif font-bold text-xs shrink-0 transition-colors shadow cursor-pointer"
              >
                {readingArticle.conversionProduct.ctaText} ({readingArticle.conversionProduct.price})
              </button>
            </div>
          )}

          {/* 延伸閱讀 · 推薦其他文章 */}
          <section className="pt-4 space-y-4">
            <h2 className="text-lg font-serif font-bold text-[#F4EFEA] border-b border-[#1E3A5F]/40 pb-2">
              延伸閱讀 · 推薦文章
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {getRecommendedArticles(readingArticle, ARTICLES_DATA, 3).map((rec) => (
                <div
                  key={rec.id}
                  onClick={() => handleOpenArticle(rec)}
                  className="group bg-[#181A1D] hover:bg-[#1E2227] border border-[#1E3A5F]/50 hover:border-[#D97706]/70 rounded-xl p-4 flex flex-col justify-between transition-all cursor-pointer"
                >
                  <div className="space-y-2">
                    <span className="inline-block px-2 py-0.5 rounded bg-[#1E3A5F]/40 text-[#D97706] text-[10px] font-medium border border-[#D97706]/30">
                      {rec.category}
                    </span>
                    <h3 className="text-xs sm:text-sm font-serif font-bold text-[#F4EFEA] group-hover:text-[#D97706] transition-colors line-clamp-2">
                      {rec.title}
                    </h3>
                    <p className="text-[11px] text-[#A4B3C6] font-serif line-clamp-2 leading-relaxed">
                      {rec.summary}
                    </p>
                  </div>
                  <div className="pt-3 mt-3 border-t border-[#1E3A5F]/30 flex items-center justify-between text-[11px] text-[#D97706] font-serif font-bold">
                    <span>閱讀文章</span>
                    <span>→</span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        </article>
      </div>
    );
  }

  return (
    <div className="w-full min-h-screen bg-[#121315] text-[#F4EFEA] font-sans pb-24">
      {/* Top Banner Navigation */}
      <div className="border-b border-[#1E3A5F]/40 bg-[#16181A]/95 sticky top-16 z-30 backdrop-blur">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 h-12 flex items-center justify-between text-xs">
          <button
            onClick={onNavigateHome}
            className="flex items-center space-x-1.5 text-[#D97706] hover:text-[#F4EFEA] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>返回網站首頁</span>
          </button>
          <div className="text-[#A4B3C6] font-serif">
            首頁 <span className="mx-1">/</span> <span className="text-[#F4EFEA]">命理誌</span>
          </div>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 md:px-10 pt-8 space-y-10">
        {/* ========================================================= */}
        {/* SECTION 1: Page Header Title */}
        {/* ========================================================= */}
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <h1 className="text-3xl sm:text-4xl font-serif font-bold tracking-wide text-[#F4EFEA]">
            丁蔓山 · 命理誌
          </h1>
          <p className="text-xs sm:text-sm text-[#A4B3C6] font-serif">
            八字、風水、面相、五行、擇日與流月專欄文章
          </p>
        </div>

        {/* ========================================================= */}
        {/* SECTION 2: 左右並排 — 左側 Social Links ｜ 右側 訂閱欄 (絕非 Pop-up) */}
        {/* ========================================================= */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* 左側：Social Links (Patreon, YouTube, Threads) + 預留運程書 */}
          <div className="lg:col-span-5 rounded-2xl bg-[#16191D] border border-[#1E3A5F]/50 p-6 flex flex-col justify-between space-y-4 shadow-xl">
            <div className="flex items-center space-x-2 border-b border-[#1E3A5F]/40 pb-3">
              <Share2 className="w-4 h-4 text-[#D97706]" />
              <h2 className="text-base sm:text-lg font-serif font-bold text-[#F4EFEA]">
                社群與課程
              </h2>
            </div>

            <div className="flex-1 flex flex-col justify-between gap-3">
              {/* 1. Patreon 課程 */}
              <a
                href="https://www.patreon.com/c/tingmanshan"
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-[#191C20] hover:bg-[#1E232A] border border-[#1E3A5F]/50 hover:border-[#D97706] rounded-xl p-4 flex items-center justify-between gap-4 transition-all duration-200"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-[#D97706]/15 border border-[#D97706]/40 flex items-center justify-center text-[#D97706]">
                    <GraduationCap className="w-5 h-5" />
                  </div>
                  <h3 className="text-base sm:text-lg font-serif font-bold text-[#F4EFEA] group-hover:text-[#D97706] transition-colors">
                    Patreon 課程
                  </h3>
                </div>
                <ExternalLink className="w-4 h-4 shrink-0 text-[#A4B3C6] group-hover:text-[#D97706] transition-colors" />
              </a>

              {/* 2. YouTube */}
              <a
                href="https://www.youtube.com/@tingmanshan"
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-[#191C20] hover:bg-[#1E232A] border border-[#1E3A5F]/50 hover:border-[#EF4444] rounded-xl p-4 flex items-center justify-between gap-4 transition-all duration-200"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-[#EF4444]/15 border border-[#EF4444]/40 flex items-center justify-center text-[#EF4444]">
                    <Youtube className="w-5 h-5" />
                  </div>
                  <h3 className="text-base sm:text-lg font-serif font-bold text-[#F4EFEA] group-hover:text-[#EF4444] transition-colors">
                    YouTube
                  </h3>
                </div>
                <ExternalLink className="w-4 h-4 shrink-0 text-[#A4B3C6] group-hover:text-[#EF4444] transition-colors" />
              </a>

              {/* 3. Threads */}
              <a
                href="https://www.threads.com/@ting.manshan"
                target="_blank"
                rel="noopener noreferrer"
                className="group bg-[#191C20] hover:bg-[#1E232A] border border-[#1E3A5F]/50 hover:border-[#D97706] rounded-xl p-4 flex items-center justify-between gap-4 transition-all duration-200"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-white/10 border border-white/20 flex items-center justify-center text-white">
                    <span className="font-mono font-bold text-sm">@</span>
                  </div>
                  <h3 className="text-base sm:text-lg font-serif font-bold text-[#F4EFEA] group-hover:text-[#D97706] transition-colors">
                    Threads
                  </h3>
                </div>
                <ExternalLink className="w-4 h-4 shrink-0 text-[#A4B3C6] group-hover:text-[#D97706] transition-colors" />
              </a>

              {/* 4. 預留位置：丁蔓山 運程書 */}
              <div className="bg-[#14171A] border border-dashed border-[#D97706]/40 rounded-xl p-4 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 shrink-0 rounded-xl bg-[#D97706]/10 border border-[#D97706]/30 flex items-center justify-center text-[#D97706]">
                    <BookOpen className="w-5 h-5" />
                  </div>
                  <h3 className="text-base sm:text-lg font-serif font-bold text-[#F4EFEA]">
                    運程書
                  </h3>
                </div>
                <span className="px-2.5 py-1 rounded text-[11px] font-mono bg-[#D97706]/15 text-[#D97706] border border-[#D97706]/30 shrink-0">
                  即將推出
                </span>
              </div>
            </div>
          </div>

          {/* 右側：INLINE 訂閱表格 (絕非 Pop-up，純嵌入表單，簡化文字) */}
          <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#1E242B] to-[#15181C] border border-[#D97706]/40 p-6 sm:p-8 shadow-2xl relative overflow-hidden flex flex-col justify-center">
            <div className="absolute top-0 right-0 w-72 h-72 bg-[#D97706]/5 rounded-full blur-3xl pointer-events-none" />

            <div className="w-full space-y-5 relative z-10">
              <div className="text-center">
                <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#F4EFEA]">
                  訂閱《命理誌》
                </h2>
              </div>

              {isSubscribed ? (
                <div className="p-6 rounded-xl bg-[#142A1D] border border-[#22C55E]/40 text-center space-y-3">
                  <CheckCircle className="w-10 h-10 text-[#22C55E] mx-auto" />
                  <h3 className="text-base font-serif font-bold text-[#F4EFEA]">
                    感謝您的訂閱！
                  </h3>
                  <p className="text-xs text-[#86EFAC] font-serif leading-relaxed">
                    {emailSentStatus
                      ? '已成功登記您的郵箱，並自動寄出確認電郵（內含為您精選的推薦文章網址）。'
                      : '已成功登記您的郵箱，最新文章與運程指引將直送您的信箱。'}
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsSubscribed(false)}
                    className="text-xs text-[#A4B3C6] hover:text-white underline pt-2 cursor-pointer"
                  >
                    登記另一個電子信箱
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubscribeSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-mono text-[#A4B3C6] mb-1.5">
                        姓名
                      </label>
                      <input
                        type="text"
                        value={subName}
                        onChange={(e) => setSubName(e.target.value)}
                        placeholder="例：陳先生 / Alice"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#121417] border border-[#1E3A5F]/60 text-xs text-[#F4EFEA] focus:border-[#D97706] focus:outline-none transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-mono text-[#A4B3C6] mb-1.5">
                        電子信箱 (必填) <span className="text-[#D97706]">*</span>
                      </label>
                      <input
                        type="email"
                        required
                        value={subEmail}
                        onChange={(e) => setSubEmail(e.target.value)}
                        placeholder="name@example.com"
                        className="w-full px-4 py-2.5 rounded-xl bg-[#121417] border border-[#1E3A5F]/60 text-xs text-[#F4EFEA] focus:border-[#D97706] focus:outline-none transition-colors"
                      />
                    </div>
                  </div>

                  {/* Topics Selection */}
                  <div className="space-y-2 pt-1">
                    <label className="block text-xs font-mono text-[#A4B3C6]">
                      接收的專欄內容 (預設全選)：
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {TOPIC_OPTIONS.map((t) => {
                        const checked = selectedTopics.includes(t);
                        return (
                          <button
                            type="button"
                            key={t}
                            onClick={() => handleToggleTopic(t)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-all cursor-pointer ${
                              checked
                                ? 'bg-[#D97706]/20 border-[#D97706] text-[#F4EFEA]'
                                : 'bg-[#14171A] border-[#1E3A5F]/40 text-[#6B7280] hover:text-[#A4B3C6]'
                            }`}
                          >
                            {checked ? '✓ ' : '+ '} {t}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {subError && (
                    <div className="text-xs text-[#EF4444] font-mono">{subError}</div>
                  )}

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 rounded-xl bg-[#D97706] hover:bg-[#B45309] disabled:opacity-60 text-[#121315] font-serif font-bold text-sm tracking-wide transition-all shadow-lg shadow-[#D97706]/20 cursor-pointer"
                    >
                      {isSubmitting ? '訂閱處理中...' : '免費訂閱'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* ========================================================= */}
        {/* SECTION 3: 分類文章 (去除重覆項目與冗餘標籤) */}
        {/* ========================================================= */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[#1E3A5F]/40 pb-4 gap-4">
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#F4EFEA]">
              分類文章
            </h2>

            {/* Filter Pills */}
            <div className="flex flex-wrap gap-2 text-xs">
              <button
                onClick={() => setSelectedFilter('全部')}
                className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                  selectedFilter === '全部'
                    ? 'bg-[#D97706] text-[#121315] font-bold shadow'
                    : 'bg-[#1E232A] text-[#A4B3C6] hover:text-white border border-[#1E3A5F]/40'
                }`}
              >
                全部 ({ARTICLES_DATA.length})
              </button>
              {TOPIC_OPTIONS.map((cat) => {
                const count = ARTICLES_DATA.filter(a => matchesCategory(a.category, cat)).length;
                const active = selectedFilter === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => setSelectedFilter(cat)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-all cursor-pointer ${
                      active
                        ? 'bg-[#D97706] text-[#121315] font-bold shadow'
                        : 'bg-[#1E232A] text-[#A4B3C6] hover:text-white border border-[#1E3A5F]/40'
                    }`}
                  >
                    {cat} ({count})
                  </button>
                );
              })}
            </div>
          </div>

          {/* Articles Grid */}
          {filteredArticles.length === 0 ? (
            <div className="rounded-xl bg-[#181A1D] border border-[#1E3A5F]/40 p-10 text-center text-xs text-[#A4B3C6] font-serif">
              此分類文章正在整理上載中，敬請期待。
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filteredArticles.map((article) => (
                <div
                  key={article.id}
                  onClick={() => handleOpenArticle(article)}
                  className="group bg-[#181A1D] hover:bg-[#1E2227] border border-[#1E3A5F]/50 hover:border-[#D97706]/70 rounded-xl p-5 flex flex-col justify-between transition-all duration-300 hover:-translate-y-1 hover:shadow-xl cursor-pointer"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[11px] text-[#A4B3C6]">
                      <span className="px-2.5 py-0.5 rounded bg-[#1E3A5F]/40 text-[#D97706] font-medium border border-[#D97706]/30">
                        {article.category}
                      </span>
                      <span className="flex items-center space-x-1 font-mono text-[11px]">
                        <Clock className="w-3 h-3 text-[#A4B3C6]" />
                        <span>{article.readTime}</span>
                      </span>
                    </div>

                    <h3 className="text-sm sm:text-base font-serif font-bold text-[#F4EFEA] group-hover:text-[#D97706] transition-colors leading-snug line-clamp-2">
                      {article.title}
                    </h3>

                    <p className="text-xs text-[#A4B3C6] font-serif leading-relaxed line-clamp-3">
                      {article.summary}
                    </p>
                  </div>

                  <div className="pt-4 mt-4 border-t border-[#1E3A5F]/30 flex items-center justify-between text-xs">
                    <span className="text-[11px] font-mono text-[#6B7280]">
                      {article.publishedDate} · {article.author}
                    </span>
                    <span className="font-serif font-bold text-[#D97706] group-hover:translate-x-1 transition-transform flex items-center space-x-1">
                      <span>閱讀文章</span>
                      <span>→</span>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}