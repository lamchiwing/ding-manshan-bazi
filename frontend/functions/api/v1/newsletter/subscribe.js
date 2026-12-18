// Cloudflare Pages Function: /api/v1/newsletter/subscribe
// 1. 將訂閱者資料寫入 Supabase newsletter_subscribers 資料表（管理員可於 Supabase Table Editor 查看與匯出）
// 2. 透過 Resend 自動寄出確認訂閱電郵，內文附上符合訂閱主題的精選推薦文章 URL

const JSON_HEADERS = { 'Content-Type': 'application/json' };
const BASE_URL = 'https://www.tingmanshan.com';

const fail = (status, error, message) =>
  new Response(JSON.stringify({ ok: false, error, message }), { status, headers: JSON_HEADERS });

const escapeHtml = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

function buildConfirmationEmail({ name, topics, articles }) {
  const greetingName = name ? `${name} 您好，` : '您好，';
  const topicsText = topics.length > 0 ? topics.join('、') : '命理誌全系列';

  const articleRowsHtml = articles
    .map(
      (art) => `
      <tr>
        <td style="padding:14px 16px;background:#181A1D;border:1px solid #2A3B4C;border-radius:10px;">
          <div style="font-size:11px;color:#D97706;font-weight:bold;margin-bottom:4px;">${escapeHtml(art.category)}</div>
          <div style="font-size:15px;font-weight:bold;color:#F4EFEA;margin-bottom:6px;">
            <a href="${escapeHtml(art.url)}" style="color:#F4EFEA;text-decoration:none;">${escapeHtml(art.title)}</a>
          </div>
          <div style="font-size:13px;color:#A4B3C6;line-height:1.6;margin-bottom:8px;">${escapeHtml(art.summary)}</div>
          <div style="font-size:12px;">
            <a href="${escapeHtml(art.url)}" style="color:#D97706;text-decoration:underline;word-break:break-all;">${escapeHtml(art.url)}</a>
          </div>
        </td>
      </tr>
      <tr><td style="height:10px;"></td></tr>`,
    )
    .join('');

  const html = `<!doctype html>
<html lang="zh-HK">
<body style="margin:0;padding:24px 12px;background:#121315;color:#F4EFEA;font-family:'PingFang HK','Microsoft JhengHei',sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:0 auto;background:#16181A;border:1px solid #2A3B4C;border-radius:14px;overflow:hidden;">
    <tr>
      <td style="padding:24px 24px 16px;border-bottom:1px solid #2A3B4C;">
        <div style="font-size:18px;font-weight:bold;letter-spacing:2px;color:#F4EFEA;">
          <span style="color:#D97706;">丁｜</span>蔓山 命理誌
        </div>
        <div style="font-size:12px;color:#A4B3C6;margin-top:4px;">訂閱確認與精選文章推薦</div>
      </td>
    </tr>
    <tr>
      <td style="padding:24px;">
        <p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#F4EFEA;">
          ${escapeHtml(greetingName)}
        </p>
        <p style="margin:0 0 14px;font-size:14px;line-height:1.7;color:#CBD5E1;">
          感謝您訂閱《丁蔓山命理誌》！我們已成功登記您的電子信箱，並為您記錄您感興趣的主題：<strong style="color:#D97706;">${escapeHtml(topicsText)}</strong>。
        </p>
        <p style="margin:0 0 16px;font-size:14px;line-height:1.7;color:#CBD5E1;">
          以下為您精選相關的推薦文章，歡迎隨時點擊閱讀：
        </p>
        <table width="100%" cellpadding="0" cellspacing="0">
          ${articleRowsHtml}
        </table>
        <div style="margin-top:18px;text-align:center;">
          <a href="${BASE_URL}/?page=articles" style="display:inline-block;padding:11px 22px;background:#D97706;color:#121315;font-weight:bold;font-size:13px;border-radius:8px;text-decoration:none;">
            前往《丁蔓山命理誌》瀏覽更多文章
          </a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="padding:16px 24px;border-top:1px solid #2A3B4C;font-size:11px;color:#8A99AD;line-height:1.6;">
        此電郵由系統自動發出。如需取消訂閱或有任何查詢，歡迎電郵至 inquiry@tingmanshan.com。<br/>
        網站：${BASE_URL}
      </td>
    </tr>
  </table>
</body>
</html>`;

  const text = [
    `${greetingName}`,
    '',
    `感謝您訂閱《丁蔓山命理誌》！`,
    `已登記您感興趣的主題：${topicsText}`,
    '',
    '為您精選的推薦文章：',
    ...articles.map((a, i) => `${i + 1}. [${a.category}] ${a.title}\n   ${a.url}`),
    '',
    `瀏覽全部文章：${BASE_URL}/?page=articles`,
  ].join('\n');

  return { html, text };
}

export async function onRequestPost(context) {
  try {
    const { request, env } = context;

    let body;
    try {
      body = await request.json();
    } catch {
      return fail(400, 'INVALID_JSON', '請求內容不是有效的 JSON');
    }

    const email = String(body?.email ?? '').trim().toLowerCase().slice(0, 200);
    const name = String(body?.name ?? '').trim().slice(0, 100);
    const topics = Array.isArray(body?.topics)
      ? body.topics.map((t) => String(t).trim().slice(0, 30)).filter(Boolean).slice(0, 12)
      : [];

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return fail(400, 'INVALID_EMAIL', '請輸入正確的電子郵件地址');
    }

    const rawRecs = Array.isArray(body?.recommendedArticles) ? body.recommendedArticles : [];
    const articles = rawRecs
      .slice(0, 3)
      .map((item) => {
        const slug = String(item?.id ?? '').replace(/[^a-z0-9-]/g, '');
        const safeUrl = slug ? `${BASE_URL}/articles/${slug}` : `${BASE_URL}/?page=articles`;
        return {
          title: String(item?.title ?? '丁蔓山命理誌精選文章').slice(0, 120),
          category: String(item?.category ?? '命理誌').slice(0, 30),
          summary: String(item?.summary ?? '').slice(0, 200),
          url: safeUrl,
        };
      });

    if (articles.length === 0) {
      articles.push({
        title: '八字暗藏殺機：官殺混雜是甚麼？',
        category: '八字',
        summary: '深入剖析正官七殺分別、對事業決策的影響，及去留取清、食傷制殺與印綬化殺思路。',
        url: `${BASE_URL}/articles/bazi-guan-sha-hun-za`,
      });
    }

    // 1. 寫入 Supabase newsletter_subscribers
    let savedToDb = false;
    const rawSupabaseUrl = env.SUPABASE_URL || env.VITE_SUPABASE_URL;
    if (rawSupabaseUrl && env.SUPABASE_SERVICE_ROLE_KEY) {
      const supabaseUrl = rawSupabaseUrl.replace(/\/$/, '');
      const now = new Date().toISOString();
      const sbRes = await fetch(`${supabaseUrl}/rest/v1/newsletter_subscribers?on_conflict=email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: env.SUPABASE_SERVICE_ROLE_KEY,
          Authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`,
          Prefer: 'resolution=merge-duplicates,return=minimal',
        },
        body: JSON.stringify({
          email,
          name,
          topics,
          source: 'articles-hub',
          status: 'active',
          updated_at: now,
        }),
      });
      if (sbRes.ok) {
        savedToDb = true;
      } else {
        console.error('Supabase newsletter_subscribers error:', sbRes.status, await sbRes.text());
      }
    }

    // 2. 寄送自動確認電郵（透過 Resend API）
    let emailSent = false;
    if (env.RESEND_API_KEY) {
      const fromAddress = env.RESEND_FROM_EMAIL || '丁蔓山｜命理誌 <noreply@tingmanshan.com>';
      const { html, text } = buildConfirmationEmail({ name, topics, articles });
      const mailRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${env.RESEND_API_KEY}`,
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [email],
          subject: '感謝訂閱《丁蔓山命理誌》｜為您精選的推薦文章',
          html,
          text,
        }),
      });
      if (mailRes.ok) {
        emailSent = true;
      } else {
        console.error('Resend confirmation email error:', mailRes.status, await mailRes.text());
      }
    }

    return new Response(
      JSON.stringify({
        ok: true,
        savedToDb,
        emailSent,
        recommendedUrls: articles.map((a) => a.url),
      }),
      { status: 200, headers: JSON_HEADERS },
    );
  } catch (err) {
    console.error('Newsletter subscribe error:', err);
    return fail(500, 'SERVER_ERROR', '訂閱處理時發生錯誤，請稍後再試');
  }
}
