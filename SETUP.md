# إعداد الباكند (Supabase)

مشروعك فيه جداول موجودة (stories, comments, profiles, reports, drafts, story_likes, user_problems)،
والسكريبت لا يحذف شيئاً.

1. Supabase → SQL Editor → الصق `supabase/migrations/20261211000001_adapt_existing.sql` → Run.
2. Authentication → Sign In / Providers → فعّل **Allow anonymous sign-ins**.
3. المفتاح موجود في `js/config.js` (publishable).
4. يوتيوب: `supabase secrets set YOUTUBE_API_KEY=...` ثم `supabase functions deploy youtube-videos`.
5. لا تفعّل CAPTCHA في Authentication → Attack Protection حالياً: التطبيق لا يرسل رمز CAPTCHA عند إنشاء الحساب المجهول، فتفعيله يوقف إنشاء الحسابات. اعتمد على حدود الطلبات الافتراضية في Supabase (Authentication → Rate Limits) إلى أن يُضاف ودجت CAPTCHA للتطبيق.
6. البلاغات في جدول `reports` وملاحظات المشاكل في `user_problems` (من لوحة Supabase).

ملاحظة: المسودات تُحفظ على جهاز المستخدم فقط. جدولا `drafts` و`story_likes` غير مستعملين حالياً.
