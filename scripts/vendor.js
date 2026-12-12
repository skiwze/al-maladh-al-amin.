// ينسخ مكتبة Supabase وخط Cairo من node_modules إلى التطبيق ليعمل بدون الاعتماد على CDN.
// آمن: أي فشل هنا لا يوقف npm install، ويبقى التطبيق يستعمل CDN كاحتياط.
const fs = require("fs");
const path = require("path");
const root = path.join(__dirname, "..");
const targets = ["", "www"]; // نسخة الجذر ونسخة www تبقيان متطابقتين

function step(name, fn) {
  try { fn(); } catch (e) { console.warn("[vendor] " + name + " تخطّي: " + e.message); }
}
function put(rel, data) {
  targets.forEach(function (t) {
    const f = path.join(root, t, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, data);
  });
}

step("supabase", function () {
  const src = path.join(root, "node_modules", "@supabase", "supabase-js", "dist", "umd", "supabase.js");
  if (!fs.existsSync(src)) throw new Error("الملف غير موجود: " + src);
  put(path.join("js", "vendor", "supabase.js"), fs.readFileSync(src));
  console.log("[vendor] supabase.js جاهز");
});

step("cairo", function () {
  const dir = path.join(root, "node_modules", "@fontsource", "cairo", "files");
  if (!fs.existsSync(dir)) throw new Error("حزمة @fontsource/cairo غير موجودة");
  const ranges = {
    arabic: "U+0600-06FF,U+0750-077F,U+0870-088E,U+0890-0891,U+0897-08E1,U+08E3-08FF,U+200C-200E,U+2010-2011,U+204F,U+2E41,U+FB50-FDFF,U+FE70-FE74,U+FE76-FEFC",
    latin: "U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+0304,U+0308,U+0329,U+2000-206F,U+20AC,U+2122,U+2191,U+2193,U+2212,U+2215,U+FEFF,U+FFFD"
  };
  let css = "/* مولَّد تلقائياً بواسطة scripts/vendor.js — لا تعدّله يدوياً */\n";
  let n = 0;
  [400, 600, 700, 800].forEach(function (w) {
    Object.keys(ranges).forEach(function (sub) {
      const name = "cairo-" + sub + "-" + w + "-normal.woff2";
      const f = path.join(dir, name);
      if (!fs.existsSync(f)) return;
      put(path.join("fonts", name), fs.readFileSync(f));
      css += "@font-face{font-family:\"Cairo\";font-style:normal;font-display:swap;font-weight:" + w +
        ";src:url(\"../fonts/" + name + "\") format(\"woff2\");unicode-range:" + ranges[sub] + ";}\n";
      n++;
    });
  });
  if (!n) throw new Error("لم أجد ملفات الخط المتوقعة");
  put(path.join("css", "fonts.css"), css);
  console.log("[vendor] خط Cairo جاهز (" + n + " ملف)");
});
