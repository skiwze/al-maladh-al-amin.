# مشروع الملاذ الآمن — تجهيز Android باستخدام Capacitor

تم تجهيز نسخة Android من ملفات HTML/CSS/JavaScript الأصلية. الأيقونة المعتمدة مدمجة في:
- `assets/icon.png` (مصدر الأيقونات، 1024×1024)
- `assets/icon-only.png` و`assets/icon-foreground.png`
- `www/assets/icon-only.png` وتظهر كذلك كأيقونة المتصفح والـ manifest.

معرّف التطبيق: `com.almaladh.alamin`
اسم التطبيق: `الملاذ الآمن`

## المتطلبات
- Node.js LTS وnpm
- Android Studio مع Android SDK وBuild Tools
- JDK متوافق مع إصدار Android Gradle Plugin الذي ينشئه Capacitor

> `npm install` ينسخ تلقائياً مكتبة Supabase وخط Cairo إلى التطبيق (scripts/vendor.js) ليعمل بدون CDN.
> `npm run android:icons` يطبّق أيقونات أندرويد الجاهزة من مجلد `android-res/`.

## إنشاء مشروع Android لأول مرة
افتح Terminal داخل هذا المجلد (`al_maladh_al_amin_app`) وشغّل:

```bash
npm install
npx cap add android
npx cap sync android
npm run android:icons
npx cap open android
```

إذا كان مجلد `android` موجوداً من قبل، لا تشغّل `npx cap add android` مرة ثانية؛ استعمل:

```bash
npm install
npx cap sync android
npm run android:icons
npx cap open android
```

## إنشاء APK للتجربة
من Android Studio اختر **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
أو من Terminal داخل مجلد `android`:

```bash
./gradlew assembleDebug
```

المسار المعتاد: `android/app/build/outputs/apk/debug/app-debug.apk`.

## إنشاء AAB للنشر في Google Play
من Android Studio اختر **Build → Generate Signed Bundle / APK → Android App Bundle**، ثم أنشئ مفتاح توقيع (keystore) واحفظه في مكان آمن جداً.
أو بعد إعداد توقيع release:

```bash
./gradlew bundleRelease
```

المسار المعتاد: `android/app/build/outputs/bundle/release/app-release.aab`.

## قبل النشر
1. اختبر التطبيق على هاتف Android حقيقي: الدخول المجهول، نشر القصص، التعليقات، البلاغات، والمسودات.
2. راجع سياسات RLS في Supabase وفعّل CAPTCHA حسب ملف `SETUP.md`.
3. لا تضع مفتاح `service_role` داخل التطبيق، ولا تشارك ملف keystore أو كلمة مروره.
4. تأكد من إعدادات صفحة التطبيق وسياسة الخصوصية ومتطلبات Google Play قبل النشر.

## ملاحظة
هذا الأرشيف يحتوي على مصدر التطبيق وإعداد Capacitor والأيقونة المدمجة. لم يتم إنشاء APK أو AAB داخله؛ بناء ملفات Android النهائية يتطلب Android Studio/Android SDK وتوقيع إصدار للنشر.
