// الملاذ الآمن — طبقة البيانات على Supabase.
// القصص والتعليقات والبلاغات مشتركة بين كل المستخدمين. المسودات تبقى على جهاز صاحبها فقط.
(function (root) {
  "use strict";
  var cfg = root.APP_CONFIG || {};
  var PAGE = 10, FEED_MAX = 300, MAX_STORY = 20000, MAX_TITLE = 200, MAX_COMMENT = 5000;
  var K_OUT = "al-maladh-amin.loggedout", K_DRAFTS = "al-maladh-amin.drafts.v2", K_THEME = "al-maladh-amin.theme";
  var CATS = [
    { id: "love", name: "الحب والعلاقات", icon: "♥" },
    { id: "family", name: "العائلة", icon: "⌂" },
    { id: "betrayal", name: "الخيانة والغدر", icon: "⚠" },
    { id: "friendship", name: "الصداقة", icon: "☺" },
    { id: "confession", name: "الاعترافات", icon: "✎" },
    { id: "regret", name: "الندم والأخطاء", icon: "↺" },
    { id: "life", name: "تجارب الحياة", icon: "▲" },
    { id: "untold", name: "قصص لا أستطيع قولها لأحد", icon: "★" }
  ];
  var REASONS = ["السب والشتم", "التنمر", "التهديد", "التشهير", "كشف معلومات شخصية", "محتوى غير لائق", "محتوى خطير", "سبب آخر"];
  var sb = null, profile = null, feed = [], plan = null;

  // ——— أدوات ———
  function lsGet(k) { try { return root.localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { root.localStorage.setItem(k, v); } catch (e) { /* تجاهل */ } }
  var loggedOut = lsGet(K_OUT) === "1";
  function setLoggedOut(v) { loggedOut = !!v; lsSet(K_OUT, v ? "1" : "0"); }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function clean(v) { return String(v == null ? "" : v).trim(); }
  function catName(id) { var c = CATS.filter(function (x) { return x.id === id; })[0]; return c ? c.name : ""; }
  function idOf(x) { return x.id; }
  function checkText(title, body) {
    if (title.length > MAX_TITLE) throw new Error("العنوان أطول من " + MAX_TITLE + " حرفاً.");
    if (body.length > MAX_STORY) throw new Error("الحد الأقصى للقصة " + MAX_STORY + " حرف.");
  }
  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)), t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function later(fn) { return new Promise(function (resolve) { resolve(fn()); }); }

  function client() {
    if (sb) return sb;
    if (!cfg.SUPABASE_URL || !cfg.SUPABASE_ANON_KEY || /^PUT_/.test(cfg.SUPABASE_ANON_KEY)) {
      throw new Error("لم يتم إعداد الاتصال بالخادم. ضع مفتاح Supabase في js/config.js.");
    }
    if (!root.supabase || !root.supabase.createClient) throw new Error("تعذر تحميل مكتبة Supabase. تحقق من الإنترنت.");
    sb = root.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "al-maladh-amin.auth" }
    });
    return sb;
  }
  function fail(err) {
    if (err instanceof Error && err.arabic) return err;
    var code = err && err.code, msg = String((err && err.message) || err || ""), text;
    if (code === "23505") text = "أبلغت عن هذا المحتوى من قبل.";
    else if (code === "23514") text = "النص فارغ أو أطول من الحد المسموح.";
    else if (code === "P0002") text = "المحتوى غير موجود.";
    else if (code === "PGRST301" || /jwt/i.test(msg)) text = "انتهت الجلسة. سجّل الدخول من جديد.";
    else if (code === "42501" || /row-level security/i.test(msg)) text = "لا تملك صلاحية تنفيذ هذا الإجراء.";
    else if (/anonymous/i.test(msg)) text = "تسجيل الدخول المجهول غير مفعّل في Supabase.";
    else if (/fetch|network|load failed/i.test(msg)) text = "تعذر الاتصال بالخادم. تحقق من الإنترنت.";
    else text = "حدث خطأ غير متوقع. حاول مرة أخرى.";
    var e = new Error(text); e.code = code; e.arabic = true; return e;
  }
  function run(q) {
    return Promise.resolve(q).then(function (r) {
      if (r && r.error) throw fail(r.error);
      return r ? r.data : null;
    }, function (e) { throw fail(e); });
  }
  function needMe() { var a = current(); if (!a) throw new Error("سجّل الدخول أولاً."); return a; }

  function ts(v) { return v ? Date.parse(v) : null; }
  function mapStory(r) { return { id: r.id, aid: r.author_id, num: r.account_number, cat: r.category, title: r.title || "", text: r.content, at: ts(r.created_at), updatedAt: ts(r.updated_at) }; }
  function mapCard(r) { return { id: r.id, aid: r.author_id, num: r.author_num, cat: r.cat, title: r.title || "", text: r.preview || "", at: ts(r.created_at), commentCount: Number(r.comment_count) || 0 }; }
  function mapComment(r) {
    var c = { id: r.id, aid: r.author_id, num: r.account_number, text: r.content, at: ts(r.created_at), updatedAt: ts(r.updated_at) };
    if (r.parent_id) c.parentId = r.parent_id;
    return c;
  }

  // ——— الحسابات: حساب مجهول من Supabase، ورقمه يتزايد دائماً ولا يُعاد استخدامه ———
  function loadProfile(userId) {
    return run(client().from("profiles").select("id,account_number").eq("id", userId).maybeSingle()).then(function (p) {
      profile = p ? { id: p.id, num: p.account_number } : null;
      return profile;
    });
  }
  function init() {
    return later(function () {
      return client().auth.getSession().then(function (r) {
        var s = r && r.data && r.data.session;
        if (!s) { profile = null; return null; }
        return loadProfile(s.user.id);
      });
    });
  }
  function current() { return profile && !loggedOut ? profile : null; }
  function previous() { return profile && loggedOut ? profile : null; }
  function createAccount() {
    return later(function () {
      return run(client().auth.signInAnonymously()).then(function (d) {
        return loadProfile(d.user.id);
      }).then(function (p) {
        if (!p) throw new Error("تعذر إنشاء الحساب. حاول مرة أخرى.");
        setLoggedOut(false);
        return p;
      });
    });
  }
  function resume() {
    if (!profile) throw new Error("لا يوجد حساب سابق على هذا الجهاز.");
    setLoggedOut(false);
    return profile;
  }
  function logout() { setLoggedOut(true); }

  // ——— القصص ———
  function loadFeed(cat) {
    return later(function () {
      var q = client().from("story_cards").select("*").order("created_at", { ascending: false }).limit(FEED_MAX);
      if (cat && cat !== "all") q = q.eq("cat", cat);
      return run(q).then(function (rows) { feed = (rows || []).map(mapCard); plan = null; return feed.length; });
    });
  }
  // 70% حديث و30% عشوائي من القديم، بلا تكرار (على آخر FEED_MAX قصة)
  function feedPage(cat, offset, mode) {
    var list = feed, byId = {};
    list.forEach(function (s) { byId[s.id] = s; });
    var key = [cat || "all", mode || "mix", list.length].join("|");
    if (!plan || plan.key !== key) {
      var ids;
      if (mode === "new") {
        ids = list.map(idOf);
      } else if (mode === "comments") {
        ids = list.slice().sort(function (x, y) { return y.commentCount - x.commentCount || y.at - x.at; }).map(idOf);
      } else {
        var half = Math.ceil(list.length / 2), recent = list.slice(0, half).map(idOf), older = shuffle(list.slice(half).map(idOf));
        ids = [];
        for (var k = 0; recent.length || older.length; k++) {
          var pick = k % 10 < 7 ? recent : older;
          if (!pick.length) pick = pick === recent ? older : recent;
          ids.push(pick.shift());
        }
      }
      plan = { key: key, ids: ids };
    }
    return {
      items: plan.ids.slice(offset, offset + PAGE).map(function (i) { return byId[i]; }).filter(Boolean),
      total: plan.ids.length
    };
  }
  function story(id) {
    return later(function () {
      var c = client();
      return Promise.all([
        run(c.from("stories").select("*").eq("id", id).maybeSingle()),
        run(c.from("comments").select("*").eq("story_id", id).order("created_at", { ascending: true }))
      ]).then(function (r) {
        if (!r[0]) return null;
        var s = mapStory(r[0]), all = (r[1] || []).map(mapComment), top = [], by = {};
        all.forEach(function (x) { if (!x.parentId) { x.replies = []; by[x.id] = x; top.push(x); } });
        all.forEach(function (x) { if (x.parentId && by[x.parentId]) by[x.parentId].replies.push(x); });
        s.comments = top;
        return s;
      });
    }).catch(function (e) { if (e && e.code === "22P02") return null; throw e; });
  }
  function publish(d) {
    return later(function () {
      needMe();
      var cat = clean(d.cat), title = clean(d.title), body = clean(d.text);
      if (!catName(cat)) throw new Error("اختر تصنيفاً للقصة.");
      if (!body) throw new Error("لا يمكن نشر قصة فارغة.");
      checkText(title, body);
      return run(client().from("stories").insert({ category: cat, title: title, content: body }).select().single()).then(function (r) {
        if (d.draftId) removeDraft(d.draftId);
        return mapStory(r);
      });
    });
  }
  function updateStory(id, d) {
    return later(function () {
      needMe();
      var cat = clean(d.cat), body = clean(d.text), patch;
      if (!catName(cat)) throw new Error("اختر تصنيفاً للقصة.");
      if (!body) throw new Error("لا يمكن نشر قصة فارغة.");
      patch = { category: cat, content: body };
      if (d.title !== undefined) { patch.title = clean(d.title); }
      checkText(patch.title || "", body);
      return run(client().from("stories").update(patch).eq("id", id).select().maybeSingle()).then(function (r) {
        if (!r) throw new Error("لا يمكنك تعديل هذه القصة.");
        return mapStory(r);
      });
    });
  }
  function deleteStory(id) {
    return later(function () {
      needMe();
      return run(client().from("stories").delete().eq("id", id).select("id")).then(function (rows) {
        if (!rows || !rows.length) throw new Error("لا يمكنك حذف هذه القصة.");
      });
    });
  }

  // ——— مسودات خاصة بصاحب الحساب على هذا الجهاز فقط ———
  function readDrafts() { try { return JSON.parse(lsGet(K_DRAFTS)) || {}; } catch (e) { return {}; } }
  function writeDrafts(all) {
    try { root.localStorage.setItem(K_DRAFTS, JSON.stringify(all)); } catch (e) { throw new Error("تعذر حفظ البيانات في هذا المتصفح."); }
  }
  function saveDraft(d) {
    var a = needMe(), title = clean(d.title), body = clean(d.text), all, list, dr;
    if (!title && !body) throw new Error("اكتب شيئاً قبل حفظ المسودة.");
    checkText(title, body);
    all = readDrafts(); list = all[a.id] || (all[a.id] = []);
    dr = list.filter(function (x) { return x.id === d.id; })[0];
    if (!dr) { dr = { id: uid(), aid: a.id }; list.push(dr); }
    dr.cat = clean(d.cat); dr.title = title; dr.text = body; dr.at = Date.now();
    writeDrafts(all);
    return dr;
  }
  function drafts() {
    var a = current();
    return a ? (readDrafts()[a.id] || []).slice().sort(function (x, y) { return y.at - x.at; }) : [];
  }
  function draft(id) {
    var a = current();
    return a ? ((readDrafts()[a.id] || []).filter(function (d) { return d.id === id; })[0] || null) : null;
  }
  function removeDraft(id) {
    var a = profile, all = readDrafts();
    if (!a || !all[a.id]) return;
    all[a.id] = all[a.id].filter(function (d) { return d.id !== id; });
    try { writeDrafts(all); } catch (e) { /* تجاهل */ }
  }
  function deleteDraft(id) { needMe(); removeDraft(id); }

  // ——— التعليقات والبلاغات ———
  function addComment(storyId, body) {
    return later(function () {
      needMe();
      var t = clean(body);
      if (!t) throw new Error("التعليق فارغ.");
      if (t.length > MAX_COMMENT) throw new Error("الحد الأقصى للتعليق " + MAX_COMMENT + " حرف.");
      return run(client().from("comments").insert({ story_id: storyId, content: t }).select().single()).then(mapComment);
    });
  }
  function addReply(storyId, commentId, body) {
    return later(function () {
      needMe();
      var t = clean(body);
      if (!t) throw new Error("الرد فارغ.");
      if (t.length > MAX_COMMENT) throw new Error("الحد الأقصى للتعليق " + MAX_COMMENT + " حرف.");
      return run(client().from("comments").insert({ story_id: storyId, parent_id: commentId, content: t }).select().single()).then(mapComment);
    });
  }
  function editComment(storyId, commentId, body) {
    return later(function () {
      needMe();
      var t = clean(body);
      if (!t) throw new Error("التعليق فارغ.");
      if (t.length > MAX_COMMENT) throw new Error("الحد الأقصى للتعليق " + MAX_COMMENT + " حرف.");
      return run(client().from("comments").update({ content: t }).eq("id", commentId).select().maybeSingle()).then(function (r) {
        if (!r) throw new Error("لا يمكنك تعديل هذا التعليق.");
        return mapComment(r);
      });
    });
  }
  function deleteComment(storyId, commentId) {
    return later(function () {
      needMe();
      return run(client().from("comments").delete().eq("id", commentId).select("id")).then(function (rows) {
        if (!rows || !rows.length) throw new Error("لا يمكنك حذف هذا التعليق.");
      });
    });
  }
  function report(kind, target, reason) {
    return later(function () {
      needMe();
      if (kind !== "story" && kind !== "comment") throw new Error("نوع البلاغ غير صحيح.");
      if (REASONS.indexOf(reason) < 0) throw new Error("اختر سبب الإبلاغ.");
      return run(client().from("reports").insert({ target_type: kind, target_id: target, reason: reason })).then(function () {});
    });
  }
  function problem(body) {
    return later(function () {
      needMe();
      var t = clean(body);
      if (!t) throw new Error("اكتب وصف المشكلة أولاً.");
      return run(client().from("user_problems").insert({ content: t })).then(function () {});
    });
  }

  // ——— الإعدادات ———
  function theme() { return lsGet(K_THEME) === "dark" ? "dark" : "light"; }
  function setTheme(t) { lsSet(K_THEME, t === "dark" ? "dark" : "light"); }

  root.Store = {
    CATS: CATS, REASONS: REASONS, PAGE: PAGE, MAX_STORY: MAX_STORY, MAX_TITLE: MAX_TITLE, MAX_COMMENT: MAX_COMMENT,
    catName: catName, init: init, current: current, previous: previous, createAccount: createAccount, resume: resume, logout: logout,
    loadFeed: loadFeed, feedPage: feedPage, story: story, publish: publish, updateStory: updateStory, deleteStory: deleteStory,
    saveDraft: saveDraft, drafts: drafts, draft: draft, deleteDraft: deleteDraft,
    addComment: addComment, addReply: addReply, editComment: editComment, deleteComment: deleteComment, report: report, problem: problem,
    theme: theme, setTheme: setTheme
  };
})(typeof window !== "undefined" ? window : globalThis);
