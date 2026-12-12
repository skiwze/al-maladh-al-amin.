// ينسخ أيقونات أندرويد الجاهزة (android-res/) إلى مشروع Android بعد: npx cap add android
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const src = path.join(root, "android-res");
const dst = path.join(root, "android", "app", "src", "main", "res");

if (!fs.existsSync(path.join(root, "android"))) {
  console.error("مجلد android غير موجود. شغّل أولاً: npx cap add android");
  process.exit(1);
}
// قوالب أندرويد الحديثة قد تحتوي ic_launcher*.webp، ووجودها مع .png بنفس الاسم يسبب خطأ في البناء
fs.readdirSync(dst).filter(function (d) { return d.indexOf("mipmap-") === 0; }).forEach(function (d) {
  fs.readdirSync(path.join(dst, d)).forEach(function (f) {
    if (/^ic_launcher.*\.webp$/.test(f)) fs.unlinkSync(path.join(dst, d, f));
  });
});
function copy(from, to) {
  fs.mkdirSync(to, { recursive: true });
  fs.readdirSync(from, { withFileTypes: true }).forEach(function (e) {
    const a = path.join(from, e.name), b = path.join(to, e.name);
    if (e.isDirectory()) copy(a, b); else fs.copyFileSync(a, b);
  });
}
copy(src, dst);
console.log("تم تطبيق أيقونات التطبيق على مشروع Android.");
