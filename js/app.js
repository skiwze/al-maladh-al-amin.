// الملاذ الآمن — واجهة التطبيق (مطابقة للتصميم المرجعي)
(function () {
  "use strict";
  var SPLASH_MS = 2500; // مدة شاشة البداية بالميلي ثانية (غيّرها حسب الرغبة)
  var S = window.Store, booted = false, filter = "all", mode = "mix", offset = 0, total = 0, appending = false, routeId = 0;
  var $ = function (q) { return document.querySelector(q); };
  var splash = $("#splash-screen"), welcome = $("#welcome-screen"), view = $("#view"),
      tabbar = $("#tabbar"), toastBox = $("#toast"), cf = $("#cf");
  var EMO = { love: "❤️", family: "👥", betrayal: "🤝", friendship: "🎭", confession: "💬", regret: "🏆", life: "📈", untold: "⭐" };

  function svg(d) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }
  var I = {
    moon: svg('<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>'),
    person: svg('<circle cx="12" cy="9" r="4"/><path d="M4 21c1.2-4 4.2-6 8-6s6.8 2 8 6"/>'),
    bubble: svg('<path d="M4 5h16v11H9l-5 4z"/>'),
    back: svg('<path d="M9 6l6 6-6 6"/>'),
    close: svg('<path d="M6 6l12 12M18 6L6 18"/>'),
    grid: svg('<rect x="4" y="4" width="6" height="6"/><rect x="14" y="4" width="6" height="6"/><rect x="4" y="14" width="6" height="6"/><rect x="14" y="14" width="6" height="6"/>'),
    trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
    pencil: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/>'),
    send: svg('<path d="M3 11l18-8-8 18-2-8z"/>'),
    bookmark: svg('<path d="M6 3h12v18l-6-4-6 4z"/>'),
    eye: svg('<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12z"/><circle cx="12" cy="12" r="2.5"/>'),
    warn: svg('<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17v.5"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>'),
    doc: svg('<path d="M6 3h9l3 3v15H6z"/><path d="M9 12h6M9 16h6"/>'),
    lock: svg('<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
    exit: svg('<path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h9"/>'),
    gear: svg('<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9l2.1 2.1M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1"/>')
  };
  var BACK = '<button class="ibtn" type="button" data-go="#/home" aria-label="رجوع">' + I.back + '</button>';

  // ——— أدوات مساعدة ———
  function esc(v) {
    return String(v).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function ago(t) {
    var m = (Date.now() - t) / 60000, h = Math.floor(m / 60), d = Math.floor(h / 24);
    if (m < 1) return "الآن";
    if (h < 1) return "منذ دقائق";
    if (h < 24) return h === 1 ? "منذ ساعة" : h === 2 ? "منذ ساعتين" : "منذ " + h + " ساعات";
    if (d === 1) return "منذ يوم";
    if (d === 2) return "منذ يومين";
    if (d <= 10) return "منذ " + d + " أيام";
    if (d < 30) return "منذ " + d + " يوماً";
    var mo = Math.floor(d / 30);
    if (mo < 12) return mo === 1 ? "منذ شهر" : mo === 2 ? "منذ شهرين" : mo <= 10 ? "منذ " + mo + " أشهر" : "منذ " + mo + " شهراً";
    var y = Math.floor(d / 365) || 1;
    return y === 1 ? "منذ سنة" : y === 2 ? "منذ سنتين" : "منذ " + y + " سنوات";
  }
  // أول سطر من القصة يصير العنوان البارز، والباقي يصير المتن
  function split(t) {
    var m = null, head = t.slice(0, 90), line, rest, re = /[.!؟?\n]/g, x;
    while ((x = re.exec(head))) {
      if (x[0] === "." && /\d/.test(head.charAt(x.index - 1)) && /\d/.test(head.charAt(x.index + 1))) continue;
      m = x; break;
    }
    if (m && m.index > 0) {
      line = t.slice(0, m.index); rest = t.slice(m.index + 1).trim();
    } else if (t.length > 70) {
      var cut = t.lastIndexOf(" ", 70);
      if (cut < 20) cut = 70;
      line = t.slice(0, cut) + "…"; rest = t.slice(cut).trim();
    } else {
      line = t; rest = "";
    }
    return [line.trim(), rest];
  }
  // إذا كان للقصة عنوان محفوظ نعرضه مع المتن كاملاً (بدون اقتطاع أول جملة)، وإلا نستخرج العنوان من أول سطر
  function titleBody(title, text) {
    var t = String(title == null ? "" : title).trim();
    return t ? [t, String(text == null ? "" : text)] : split(String(text == null ? "" : text));
  }
  function toast(msg) {
    toastBox.textContent = msg; toastBox.hidden = false;
    clearTimeout(toast.t);
    toast.t = setTimeout(function () { toastBox.hidden = true; }, 2600);
  }
  function showErr(id, msg) { var el = $("#" + id); if (el) el.textContent = msg || ""; }
  function applyTheme() { document.body.classList.toggle("dark", S.theme() === "dark"); }
  // نافذة تأكيد داخل التطبيق بدل رسائل المتصفح الافتراضية
  function askConfirm(message, onYes) {
    var old = document.getElementById("app-confirm");
    if (old) old.remove();
    var layer = document.createElement("div");
    layer.id = "app-confirm";
    layer.className = "dialog-backdrop";
    layer.innerHTML = '<section class="dialog-card" role="dialog" aria-modal="true" aria-labelledby="dialog-title">' +
      '<div class="dialog-mark">!</div><h3 id="dialog-title">تأكيد العملية</h3><p>' + esc(message) + '</p>' +
      '<div class="dialog-actions"><button type="button" class="dialog-cancel">إلغاء</button>' +
      '<button type="button" class="dialog-ok">تأكيد</button></div></section>';
    document.body.appendChild(layer);
    layer.querySelector(".dialog-cancel").addEventListener("click", function () { layer.remove(); });
    layer.querySelector(".dialog-ok").addEventListener("click", function () { layer.remove(); onYes(); });
    layer.addEventListener("click", function (e) { if (e.target === layer) layer.remove(); });
  }
  // تغيير الـhash يشغّل route عبر hashchange؛ إن لم يتغير نستدعيه يدوياً (بدون تحميل مزدوج)
  function go(h) { if (location.hash !== h) location.hash = h; else route(); }
  function appbar(title, start, end) {
    return '<header class="appbar"><span class="side">' + (start || "") + '</span><h1>' + esc(title || "") +
      '</h1><span class="side">' + (end || "") + '</span></header>';
  }

  // ——— مكونات العرض ———
  function who(num, t) {
    return '<div class="who"><span class="avatar">' + I.person + '</span><div><b>مجهول رقم ' + num +
      '</b><small>' + ago(t) + '</small></div></div>';
  }
  function badge(cat) { return '<span class="badge">' + (EMO[cat] || "") + ' ' + esc(S.catName(cat)) + '</span>'; }
  function reportBox(kind, id) {
    return '<details class="rep"><summary>إبلاغ</summary><select class="field">' +
      S.REASONS.map(function (r) { return '<option>' + esc(r) + '</option>'; }).join("") + '</select>' +
      '<button class="cta light" type="button" data-act="report" data-kind="' + kind + '" data-id="' + id + '">إرسال البلاغ</button></details>';
  }
  function card(s) {
    var p = titleBody(s.title, s.text);
    return '<article class="card" data-go="#/story/' + s.id + '"><div class="row">' + who(s.num, s.at) + badge(s.cat) + '</div>' +
      '<h3>' + esc(p[0]) + '</h3>' +
      (p[1] ? '<p class="snip">' + esc(p[1].slice(0, 140)) + (p[1].length > 140 ? "…" : "") + '</p>' : '') +
      '<div class="row foot"><span>' + I.bubble + ' ' + (s.commentCount || 0) + ' تعليق</span><span>اقرأ القصة ←</span></div></article>';
  }
  function comment(c, storyId) {
    var mine = S.current() && c.aid === S.current().id;
    var controls = '<div class="comment-actions">' + (!c.parentId ? '<button class="cta light small" type="button" data-act="reply" data-story="' + storyId + '" data-id="' + c.id + '">رد</button>' : '') +
      (mine ? '<button class="cta light small" type="button" data-act="editcomment" data-story="' + storyId + '" data-id="' + c.id + '">تعديل</button><button class="cta light small" type="button" data-act="delcomment" data-story="' + storyId + '" data-id="' + c.id + '">حذف</button>' : '') + '</div>';
    return '<div class="cmt">' + who(c.num, c.at) + '<p>' + esc(c.text) + '</p>' + controls + reportBox("comment", c.id) +
      ((c.replies && c.replies.length) ? '<div class="replies">' + c.replies.map(function (r) { return comment(r, storyId); }).join("") + '</div>' : '') + '</div>';
  }

  // ——— الصفحات ———
  function pageHome() {
    offset = 0; appending = false;
    var seg = [["mix", "مزيج"], ["new", "الأحدث"], ["comments", "الأكثر تعليقات"]].map(function (m) {
      return '<button type="button" data-act="mode" data-v="' + m[0] + '" aria-pressed="' + (mode === m[0]) + '">' + m[1] + '</button>';
    }).join("");
    var cats = [{ id: "all", name: "الكل" }].concat(S.CATS).map(function (c) {
      return '<button class="chip" type="button" data-act="filter" data-v="' + c.id + '" aria-pressed="' + (filter === c.id) + '">' + esc(c.name) + '</button>';
    }).join("");
    view.innerHTML = appbar("الملاذ الآمن",
        '<button class="ibtn" type="button" data-act="theme" aria-label="الوضع الليلي">' + I.moon + '</button>',
        '<img class="logo" src="assets/logo.png" alt="">') +
      '<div class="seg">' + seg + '</div>' +
      '<div class="chips">' + cats + '<button class="chip" type="button" data-go="#/categories">' + I.grid + ' كل التصنيفات</button></div>' +
      '<section class="youtube-section" aria-label="فيديوهات يوتيوب">' +
        '<div class="youtube-head"><span class="youtube-mark">▶</span><strong>قصصكم على اليوتيوب</strong>' +
        '<a href="https://www.youtube.com/@abdellah_skiwze/videos" target="_blank" rel="noopener">مشاهدة الكل <span>‹</span></a></div>' +
        '<div class="youtube-track" id="youtube-track"><div class="youtube-loading">جاري تحميل فيديوهات القناة…</div></div>' +
        '<p class="youtube-note" id="youtube-note">يتم تحديث قائمة الفيديوهات تلقائياً عند فتح التطبيق.</p>' +
      '</section>' +
      '<div class="people-heading"><strong>قصص الناس</strong><span></span></div>' +
      '<div class="wrap" id="feed"></div>';
    appendFeed();
    loadYoutubeVideos();
  }
  var ytCache = null, ytAt = 0, YT_TTL = 5 * 60 * 1000;
  function renderYoutube(videos) {
    var track = $("#youtube-track"), note = $("#youtube-note");
    if (!track) return;
    if (!videos.length) { track.innerHTML = '<div class="youtube-loading">لا توجد فيديوهات عامة متاحة حالياً.</div>'; return; }
    track.innerHTML = videos.map(function (v) {
      var thumb = v.thumbnail || "", title = esc(v.title || "فيديو من القناة"), url = v.url || ("https://www.youtube.com/watch?v=" + encodeURIComponent(v.videoId || ""));
      return '<a class="youtube-video" href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' +
        '<span class="youtube-thumb">' + (thumb ? '<img src="' + esc(thumb) + '" alt="" loading="lazy">' : '') + '<i>▶</i></span>' +
        '<b>' + title + '</b><small>' + esc(v.publishedAt ? new Date(v.publishedAt).toLocaleDateString("ar-MA") : "") + '</small></a>';
    }).join("");
    if (note) note.textContent = "تم تحميل " + videos.length + " فيديو من القناة.";
  }
  function loadYoutubeVideos() {
    if (!$("#youtube-track")) return;
    if (ytCache && Date.now() - ytAt < YT_TTL) { renderYoutube(ytCache); return; }
    var base = (window.APP_CONFIG && window.APP_CONFIG.SUPABASE_URL) || "https://jeoaegzfrsfonclelezz.supabase.co";
    fetch(base + "/functions/v1/youtube-videos")
      .then(function (res) { if (!res.ok) throw new Error("تعذر جلب الفيديوهات (" + res.status + ")"); return res.json(); })
      .then(function (data) {
        if (data && data.success === false) throw new Error(data.error || "فشل تحميل الفيديوهات");
        ytCache = Array.isArray(data.videos) ? data.videos : [];
        ytAt = Date.now();
        renderYoutube(ytCache);
      })
      .catch(function () {
        var track = $("#youtube-track"), note = $("#youtube-note");
        if (track) track.innerHTML = '<div class="youtube-loading">تعذر تحميل الفيديوهات. تأكد من نشر Edge Function باسم youtube-videos في Supabase.</div>';
        if (note) note.textContent = "";
      });
  }
  function peopleStrip(items) {
    if (!items.length) return '';
    return '<div class="people-strip" aria-label="قصص الناس">' + items.slice(0, 8).map(function (s) {
      return '<button class="people-item" type="button" data-go="#/story/' + esc(s.id) + '"><span class="people-avatar">' + I.person +
        '<i>✦</i></span><small>مجهول ' + esc(s.num) + '</small></button>';
    }).join('') + '</div>';
  }
  function appendFeed() {
    var feed = $("#feed"), rid = routeId, first = !offset, p;
    if (!feed || appending) return Promise.resolve();
    appending = true;
    if (first) { feed.innerHTML = '<div class="empty">جاري التحميل…</div>'; p = S.loadFeed(filter); } else p = Promise.resolve();
    return p.then(function () {
      if (rid !== routeId || !$("#feed")) return;
      var page = S.feedPage(filter, offset, mode);
      total = page.total;
      if (first) feed.innerHTML = peopleStrip(page.items);
      if (!page.items.length && first) {
        feed.insertAdjacentHTML('beforeend', '<div class="empty">لا توجد قصص في هذا القسم بعد. كن أول من يشارك قصته.</div>');
        return;
      }
      feed.insertAdjacentHTML("beforeend", page.items.map(card).join(""));
      offset += page.items.length;
    }).catch(function (e) {
      if (rid === routeId && $("#feed")) {
        if (first) feed.innerHTML = '<div class="empty">' + esc(e.message) + '</div>'; else toast(e.message);
      }
    }).then(function () { if (rid === routeId) appending = false; });
  }
  // تحميل تلقائي عند النزول: قصص أكثر دون زر
  view.addEventListener("scroll", function () {
    if ($("#feed") && !appending && offset < total && view.scrollTop + view.clientHeight > view.scrollHeight - 320) appendFeed();
  });

  function pageCategories() {
    view.innerHTML = appbar("تصنيفات القصص",
        '<button class="ibtn" type="button" data-go="#/home" aria-label="إغلاق">' + I.close + '</button>', '') +
      '<div class="grid">' + S.CATS.map(function (c) {
        return '<button class="cat' + (filter === c.id ? ' on' : '') + '" type="button" data-act="filter" data-v="' + c.id + '">' +
          '<span class="ico">' + EMO[c.id] + '</span>' + esc(c.name) + '</button>';
      }).join("") + '</div><div class="pad"><button class="cta" type="button" data-go="#/home">إغلاق</button></div>';
  }

  function pageWrite(_, params) {
    var editId = params.get("edit") || "", rid = routeId;
    if (!editId) return renderWrite(null, params);
    view.innerHTML = appbar("تعديل القصة", BACK, '') + '<div class="empty">جاري التحميل…</div>';
    return S.story(editId).then(function (st) {
      if (rid !== routeId) return;
      renderWrite(st && S.current() && st.aid === S.current().id ? st : null, params);
    }).catch(function () { if (rid === routeId) renderWrite(null, params); });
  }
  function renderWrite(editing, params) {
    var d = editing || ((params.get("draft") && S.draft(params.get("draft"))) || { id: "", cat: "", text: "" });
    view.innerHTML = appbar(editing ? "تعديل القصة" : "نشر قصة جديدة", BACK, '') +
      '<form id="wf" class="pad" novalidate><input type="hidden" name="draftId" value="' + esc(d.id || "") + '"><input type="hidden" name="editId" value="' + esc(editing ? editing.id : "") + '">' +
      '<label class="lbl">التصنيف</label><input type="hidden" name="cat" value="' + esc(d.cat || '') + '">' +
      '<button class="category-trigger" type="button" data-act="categoryopen"><span class="trigger-value"><span>' + (EMO[d.cat] || '▦') + '</span><span>' + esc(d.cat ? S.catName(d.cat) : 'يرجى اختيار التصنيف') + '</span></span><span class="trigger-arrow">⌄</span></button>' +
      '<textarea name="text" class="field area" placeholder="اكتب قصتك هنا...">' + esc(d.text) + '</textarea>' +
      '<div class="count" id="cnt">' + d.text.length + ' حرف</div>' +
      '<div id="prev" class="card" hidden></div><p class="error" id="werr"></p>' +
      '<label class="lbl">خيارات إضافية</label>' +
      '<div class="row2"><button class="cta light" type="button" data-act="draft">' + I.bookmark + ' حفظ كمسودة</button>' +
      '<button class="cta light" type="button" data-act="preview">' + I.eye + ' معاينة</button></div>' +
      '<button class="cta" id="pub" type="submit">' + I.send + (editing ? ' حفظ التعديلات' : ' نشر القصة') + '</button></form>';
  }

  function pageStory(id) {
    var rid = routeId, again = view.dataset.sid === id;
    if (!again) view.innerHTML = '<div class="topbar">' + BACK + '</div><div class="empty">جاري التحميل…</div>';
    return S.story(id).then(function (s) {
      if (rid !== routeId) return;
      renderStory(s, id);
    }).catch(function (e) {
      if (rid !== routeId) return;
      view.dataset.sid = "";
      view.innerHTML = '<div class="topbar">' + BACK + '</div><div class="empty">' + esc(e.message) + '</div>';
    });
  }
  function renderStory(s, id) {
    if (!s) { view.dataset.sid = ""; view.innerHTML = '<div class="topbar">' + BACK + '</div><div class="empty">هذه القصة غير موجودة.</div>'; return; }
    var p = titleBody(s.title, s.text);
    var mine = S.current() && s.aid === S.current().id;
    var storyControls = mine ? '<div class="row2"><button class="cta light" type="button" data-go="#/write?edit=' + s.id + '">' + I.pencil + ' تعديل القصة</button><button class="cta light" type="button" data-act="delstory" data-id="' + s.id + '">' + I.trash + ' حذف القصة</button></div>' : '';
    view.dataset.sid = id;
    view.innerHTML = '<div class="topbar">' + BACK + '</div>' +
      '<article class="pad sp"><div class="row">' + who(s.num, s.at) + badge(s.cat) + '</div>' +
      '<h2>' + esc(p[0]) + '</h2><div class="story-text">' + esc(p[1]) + '</div>' + storyControls + reportBox("story", s.id) +
      '<div class="foot cnt">' + I.bubble + ' ' + s.comments.length + ' تعليق</div>' +
      '<h3 class="sec">التعليقات</h3>' +
      (s.comments.length ? s.comments.map(function (c) { return comment(c, s.id); }).join("") : '<p class="note">ابدأ التعليقات بكلمات محترمة.</p>') + '</article>';
  }

  function pageDrafts() {
    var list = S.drafts();
    view.innerHTML = appbar("مسوداتي", BACK, '') + '<div class="wrap">' + (list.length ? list.map(function (d) {
      var p = titleBody(d.title, d.text || "");
      return '<article class="card"><div class="row">' +
        '<button class="ibtn" type="button" data-go="#/write?draft=' + d.id + '" aria-label="تعديل">' + I.pencil + '</button>' +
        '<h3>' + esc(p[0] || "بدون عنوان") + '</h3>' +
        '<button class="ibtn red" type="button" data-act="deldraft" data-id="' + d.id + '" aria-label="حذف">' + I.trash + '</button></div>' +
        '<p class="snip">' + esc(p[1]) + '</p><p class="note">آخر تعديل: ' + ago(d.at) + '</p></article>';
    }).join("") : '<div class="empty">لا توجد مسودات. المسودات تظهر لك وحدك.</div>') + '</div>';
  }

  function row(icon, label, control) {
    return '<div class="rowi">' + icon + '<span>' + label + '</span>' + (control || '') + '</div>';
  }
  function panel(icon, label, body) {
    return '<details><summary>' + icon + '<span>' + label + '</span></summary><div class="sub">' + body + '</div></details>';
  }
  function pageSettings() {
    var dark = S.theme() === "dark";
    view.innerHTML = appbar("الإعدادات", '<span class="ibtn">' + I.gear + '</span>', '') +
      '<div class="wrap"><div class="list">' +
      row(I.moon, "الوضع الليلي", '<button class="switch' + (dark ? " on" : "") + '" type="button" data-act="theme" aria-pressed="' + dark + '" aria-label="الوضع الليلي"><i></i></button>') +
      panel(I.warn, "الإبلاغ عن إساءة", '<textarea class="field" placeholder="اكتب تفاصيل الإساءة..."></textarea><button class="cta light" type="button" data-act="problem">إرسال</button>') +
      panel(I.info, "حول التطبيق", "الملاذ الآمن: فضاء عربي لمشاركة القصص بشكل مجهول.") +
      panel(I.doc, "قواعد المجتمع", "احترم الآخرين. ممنوع السب والتنمر والتهديد والتشهير وكشف المعلومات الشخصية. التعليقات للتفاعل المحترم فقط.") +
      panel(I.lock, "سياسة الخصوصية", "حسابك مجهول أمام بقية المستخدمين. لا نطلب اسمك أو صورتك أو بريدك أو رقم هاتفك. هذا لا يعني أنه مجهول أمام أنظمة الحماية والإدارة المخولة قانونياً. الحساب مرتبط بهذا الجهاز، وإذا حذفت التطبيق أو مسحت بياناته فلا يمكن استرجاعه.") +
      '</div><button class="cta" type="button" data-act="logout">' + I.exit + ' تسجيل الخروج</button></div>';
  }

  // ——— التوجيه ———
  var pages = { home: pageHome, categories: pageCategories, write: pageWrite, drafts: pageDrafts, settings: pageSettings, story: pageStory };
  function setTab(name) {
    var cur = name === "story" ? "home" : name;
    tabbar.querySelectorAll("button").forEach(function (b) {
      if (b.dataset.tab === cur) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
  }
  function route() {
    if (!booted) return;
    splash.hidden = true;
    if (!S.current()) {
      view.hidden = true; tabbar.hidden = true; cf.hidden = true; welcome.hidden = false;
      var prev = S.previous(), r = $("#resume");
      r.hidden = !prev;
      if (prev) r.textContent = "متابعة بحسابي السابق (مجهول رقم " + prev.num + ")";
      return;
    }
    welcome.hidden = true; view.hidden = false;
    var raw = location.hash.replace(/^#\/?/, "") || "home", q = raw.indexOf("?");
    var path = q < 0 ? raw : raw.slice(0, q), params = new URLSearchParams(q < 0 ? "" : raw.slice(q + 1));
    var parts = path.split("/"), name = Object.prototype.hasOwnProperty.call(pages, parts[0]) ? parts[0] : "home";
    routeId++;
    var keep = name === "story" && view.dataset.sid === (parts[1] || "");
    if (name !== "story") view.dataset.sid = "";
    var bare = name === "story" || name === "categories";
    view.classList.toggle("full", bare);
    tabbar.hidden = bare;
    cf.hidden = name !== "story";
    cf.dataset.story = name === "story" ? parts[1] || "" : "";
    pages[name](parts[1] || "", params);
    setTab(name);
    if (!keep) view.scrollTop = 0;
  }

  // ——— الإجراءات ———
  function onPublish(form) {
    var f = new FormData(form), btn = $("#pub"), editId = f.get("editId"), p;
    btn.disabled = true; showErr("werr", "");
    p = editId ?
      S.updateStory(editId, { cat: f.get("cat"), text: f.get("text") }) :
      S.publish({ draftId: f.get("draftId"), cat: f.get("cat"), text: f.get("text") });
    p.then(function (s) {
      toast(editId ? "تم تعديل القصة بنجاح" : "تم نشر القصة بنجاح");
      go("#/story/" + s.id);
    }).catch(function (e) {
      showErr("werr", e.message);
      var b = $("#pub"); if (b) b.disabled = false;
    });
  }
  function sendComment(form) {
    var input = form.elements.c, btn = form.querySelector(".send");
    if (btn.disabled) return;
    btn.disabled = true;
    S.addComment(form.dataset.story, input.value).then(function () {
      input.value = "";
      toast("تم نشر تعليقك");
      route();
    }).catch(function (e) { toast(e.message); }).then(function () { btn.disabled = false; });
  }
  function openCategoryPicker() {
    var current = document.querySelector('#wf [name="cat"]');
    if (!current) return;
    var layer = document.createElement("div");
    layer.className = "category-overlay";
    layer.id = "category-picker";
    layer.innerHTML = '<section class="category-dialog" role="dialog" aria-modal="true" aria-labelledby="category-dialog-title">' +
      '<header class="category-dialog-head"><div><h3 id="category-dialog-title">اختر التصنيف</h3><p>حدد التصنيف المناسب لقصتك</p></div>' +
      '<button type="button" class="ibtn" data-picker-close aria-label="إغلاق">' + I.close + '</button></header>' +
      '<div class="category-options">' + S.CATS.map(function (c) {
        var selected = c.id === current.value;
        return '<button type="button" class="category-option' + (selected ? ' selected' : '') + '" data-category-value="' + esc(c.id) + '">' +
          '<span class="option-emoji">' + (EMO[c.id] || '▦') + '</span><span class="option-name">' + esc(c.name) + '</span>' +
          '<span class="option-check">' + (selected ? '✓' : '') + '</span></button>';
      }).join("") + '</div></section>';
    document.body.appendChild(layer);
    layer.addEventListener("click", function (e) {
      if (e.target === layer || e.target.closest("[data-picker-close]")) { layer.remove(); return; }
      var option = e.target.closest("[data-category-value]");
      if (!option) return;
      current.value = option.dataset.categoryValue;
      var cat = S.CATS.find(function (c) { return c.id === current.value; });
      var trigger = document.querySelector(".category-trigger");
      if (trigger && cat) trigger.innerHTML = '<span class="trigger-value"><span>' + (EMO[cat.id] || '▦') + '</span><span>' + esc(cat.name) + '</span></span><span class="trigger-arrow">⌄</span>';
      layer.remove();
    });
  }

  function commentText(el) {
    var cm = el.closest(".cmt"), p = cm && cm.querySelector(":scope > p");
    return p ? p.textContent : "";
  }
  var act = {
    categoryopen: openCategoryPicker,
    theme: function () {
      S.setTheme(S.theme() === "dark" ? "light" : "dark"); applyTheme();
      var sw = document.querySelector(".switch"), dark = S.theme() === "dark";
      if (sw) { sw.classList.toggle("on", dark); sw.setAttribute("aria-pressed", String(dark)); }
    },
    filter: function (el) { filter = el.dataset.v; go("#/home"); },
    mode: function (el) { mode = el.dataset.v; route(); },
    preview: function () {
      var f = new FormData($("#wf")), body = String(f.get("text")).trim(), box = $("#prev");
      if (!body) { showErr("werr", "لا يمكن معاينة قصة فارغة."); return; }
      showErr("werr", "");
      box.hidden = false;
      box.innerHTML = '<div class="row">' + who(S.current().num, Date.now()) + badge(String(f.get("cat") || "")) + '</div>' +
        '<div class="story-text">' + esc(body) + '</div>';
    },
    draft: function () {
      var f = new FormData($("#wf"));
      try {
        var dr = S.saveDraft({ id: f.get("draftId"), cat: f.get("cat"), text: f.get("text") });
        $("[name=draftId]").value = dr.id;
        showErr("werr", "");
        toast("تم حفظ المسودة على هذا الجهاز");
      } catch (e) { showErr("werr", e.message); }
    },
    deldraft: function (el) {
      askConfirm("هل أنت متأكد من حذف هذه المسودة نهائياً؟", function () {
        S.deleteDraft(el.dataset.id);
        toast("تم حذف المسودة");
        route();
      });
    },
    delstory: function (el) {
      askConfirm("هل أنت متأكد من حذف هذه القصة نهائياً؟ لا يمكن التراجع عن هذا الإجراء.", function () {
        S.deleteStory(el.dataset.id).then(function () { toast("تم حذف القصة"); go("#/home"); })
          .catch(function (e) { toast(e.message); });
      });
    },
    reply: function (el) {
      var body = window.prompt("اكتب الرد على هذا التعليق:");
      if (body === null) return;
      S.addReply(el.dataset.story, el.dataset.id, body).then(function () { toast("تم إضافة الرد"); route(); })
        .catch(function (e) { toast(e.message); });
    },
    editcomment: function (el) {
      var body = window.prompt("عدّل التعليق:", commentText(el));
      if (body === null) return;
      S.editComment(el.dataset.story, el.dataset.id, body).then(function () { toast("تم تعديل التعليق"); route(); })
        .catch(function (e) { toast(e.message); });
    },
    delcomment: function (el) {
      askConfirm("هل أنت متأكد من حذف هذا التعليق؟", function () {
        S.deleteComment(el.dataset.story, el.dataset.id).then(function () { toast("تم حذف التعليق"); route(); })
          .catch(function (e) { toast(e.message); });
      });
    },
    report: function (el) {
      var box = el.parentNode;
      el.disabled = true;
      S.report(el.dataset.kind, el.dataset.id, box.querySelector("select").value).then(function () {
        box.open = false;
        toast("شكراً لمساهمتك في الحفاظ على الملاذ الآمن.");
      }).catch(function (e) { toast(e.message); }).then(function () { el.disabled = false; });
    },
    problem: function (el) {
      var box = el.parentNode.querySelector("textarea");
      el.disabled = true;
      S.problem(box.value).then(function () {
        box.value = "";
        toast("تم إرسال ملاحظتك إلى الإدارة. شكراً لك.");
      }).catch(function (e) { toast(e.message); }).then(function () { el.disabled = false; });
    },
    logout: function () {
      askConfirm("تسجيل الخروج من هذا الحساب؟ يمكنك الرجوع إليه من شاشة الترحيب.", function () {
        S.logout();
        go("");
      });
    }
  };

  // ——— التوصيل ———
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-go],[data-act]");
    if (!el) return;
    if (el.dataset.go && location.hash !== el.dataset.go) location.hash = el.dataset.go;
    if (el.dataset.act) act[el.dataset.act](el);
  });
  document.addEventListener("submit", function (e) {
    e.preventDefault();
    if (e.target.id === "wf") onPublish(e.target);
    if (e.target.id === "cf") sendComment(e.target);
  });
  document.addEventListener("input", function (e) {
    if (e.target.name === "text" && $("#cnt")) $("#cnt").textContent = e.target.value.length + " حرف";
  });
  function createNewAccount(btn) {
    btn.disabled = true;
    S.createAccount().then(function (a) {
      go("#/home");
      showWelcomeMessage(a.num);
    }).catch(function (e) { toast(e.message); }).then(function () { btn.disabled = false; });
  }
  $("#login-button").addEventListener("click", function () {
    var btn = this, prev = S.previous();
    if (btn.disabled) return;
    if (prev) {
      askConfirm("لديك حساب سابق على هذا الجهاز (مجهول رقم " + prev.num + "). إنشاء حساب جديد يعني أنك لن تستطيع الرجوع إلى الحساب القديم ولا إلى مسوداته. هل تريد المتابعة؟", function () { createNewAccount(btn); });
      return;
    }
    createNewAccount(btn);
  });
  // رسالة الترحيب: تظهر عند كل دخول للتطبيق (فتح التطبيق، حساب جديد، متابعة الحساب السابق)
  function showWelcomeMessage(num) {
    $("#welcome-number").textContent = String(num);
    $("#welcome-message").hidden = false;
    $("#welcome-continue").focus();
  }
  function closeWelcomeMessage() { $("#welcome-message").hidden = true; }
  $("#welcome-continue").addEventListener("click", closeWelcomeMessage);
  $("#welcome-close").addEventListener("click", closeWelcomeMessage);
  $("#more-info").addEventListener("click", function () { $("#info").hidden = !$("#info").hidden; });
  $("#resume").addEventListener("click", function () {
    try { var a = S.resume(); go("#/home"); showWelcomeMessage(a.num); } catch (e) { toast(e.message); }
  });
  window.addEventListener("hashchange", route);

  // إبقاء شاشة البداية الأصلية ظاهرة لمدة قصيرة، دون إظهار مؤشر التحميل.
  applyTheme();
  var initError = null;
  Promise.all([
    new Promise(function (resolve) { setTimeout(resolve, SPLASH_MS); }),
    new Promise(function (resolve) {
      if (document.readyState === "complete") resolve();
      else window.addEventListener("load", resolve, { once: true });
    }),
    Promise.resolve().then(function () { return S.init(); }).catch(function (e) { initError = e; })
  ]).then(function () {
    booted = true; route();
    if (S.current()) showWelcomeMessage(S.current().num);
    if (initError) toast(initError.message);
  });
})();
