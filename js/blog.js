// 다녀온 사람들 블로그 — 오늘(코스 카드)·여행 계획이 같이 써요
// 목록은 누구나 (jepi-proxy /blog), 요약은 로그인한 사람만 (/blogsum). 요약의 먹을 곳에 백년가게면 🏮 표시
(function () {
  const t = window.ZI18N.t;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ext = 'target="_blank" rel="noopener"';
  const EAT = new Set(["food", "bakery", "cafe", "market"]);
  const data = {}; // 검색어 → { items, sum, err, busy, sumBusy, sumErr }
  const subs = {}; // 검색어 → 다시 그리기 함수들

  // ---------- 백년가게 (data/baek.json: 시군구 코드 → [이름, 주소, 종류]) ----------
  let baekP = null, baekAll = null, baekBy = null;
  function baek() {
    if (!baekP) baekP = fetch("data/baek.json").then((r) => r.json()).catch(() => ({})).then((j) => {
      baekBy = j; baekAll = [];
      for (const code of Object.keys(j)) for (const b of j[code] || []) if (EAT.has(b[2]) && String(b[0]).replace(/\s/g, "").length >= 3) baekAll.push({ name: String(b[0]), code, addr: String(b[1] || "") });
      baekAll.sort((a, b) => b.name.length - a.name.length); // 긴 이름 먼저 (짧은 이름이 긴 이름 안에 들어 있을 때)
      return j;
    });
    return baekP;
  }
  const squash = (s) => String(s).replace(/[\s()（）·.]/g, "");
  // 요약 한 줄에 백년가게 이름이 들어 있으면 그 가게 (지역 코드를 알면 그 동네 가게를 먼저)
  function baekIn(line, code) {
    if (!baekAll) return null;
    const L = squash(line);
    const local = code ? baekAll.filter((b) => b.code === String(code)) : [];
    for (const b of local.concat(baekAll)) if (L.includes(squash(b.name))) return b;
    return null;
  }
  // '경남 의령' 같은 코스 지역 → 시군구 코드 (백년가게 주소의 앞 두 낱말로 맞춰요. 모르면 "")
  function areaCode(area) {
    if (!baekBy) return "";
    const [sd, city] = String(area || "").split(" ");
    if (!sd || !city) return "";
    for (const code of Object.keys(baekBy)) {
      const a = String((baekBy[code][0] || [])[1] || "").split(" ");
      if (a[0] === sd && a[1] && a[1].replace(/(시|군|구)$/, "") === city.replace(/(시|군|구)$/, "")) return code;
    }
    return "";
  }
  const mapLink = (name, addr) => "https://map.naver.com/p/search/" + encodeURIComponent((name + " " + String(addr || "").split(" ").slice(0, 2).join(" ")).trim());

  // ---------- 불러오기 ----------
  function notify(q) { for (const f of subs[q] || []) try { f(); } catch (e) { /* 그 화면이 닫혔어요 */ } }
  const within = (p, ms) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error(t("서버가 잠시 대답하지 않아요. 잠시 뒤 다시 해 주세요."))), ms))]);
  async function load(q, redraw) {
    if (!q) return;
    if (redraw) { subs[q] = (subs[q] || []).filter((f) => f !== redraw); subs[q].push(redraw); }
    const d = data[q] || (data[q] = {});
    if (!d.items && !d.busy) {
      d.busy = true; d.err = ""; notify(q); // 누르자마자 '블로그 찾는 중…'
      try { d.items = (await within(ZAPP.pub("/blog?q=" + encodeURIComponent(q)), 15000)).items || []; } catch (e) { d.err = e.message || String(e); }
      d.busy = false; notify(q);
    }
    if (Array.isArray(d.items) && d.items.length && ZAPP.signedIn() && !d.sum && !d.sumBusy && !d.sumErr) {
      d.sumBusy = true; notify(q);
      baek().then(() => notify(q));
      try { const j = await within(ZAPP.proxy("/blogsum?q=" + encodeURIComponent(q)), 60000); d.sum = j.sum; if (j.items && j.items.length) d.items = j.items; } catch (e) { d.sumErr = e.message || String(e); }
      d.sumBusy = false; notify(q);
    }
  }
  // 로그인하면 열어 둔 블로그의 요약을 바로 받아요
  function relogin() { for (const q of Object.keys(data)) if ((subs[q] || []).length && data[q].items && data[q].items.length && !data[q].sum) { data[q].sumErr = ""; load(q); } }
  window.addEventListener("zapp-auth", () => { if (window.ZAPP && ZAPP.signedIn()) relogin(); });

  // ---------- 그리기 (머리글·장소 칩은 부르는 쪽이) ----------
  // opts.code: 시군구 코드 (알면 그 동네 백년가게를 먼저 찾고, '이 동네 백년가게' 줄을 붙여요)
  function body(q, opts) {
    opts = Object.assign({}, opts || {});
    if (!opts.code && opts.area) opts.code = areaCode(opts.area);
    const d = q ? data[q] : null;
    if (!d) return '<div class="muted">' + esc(t("장소를 누르면 다녀온 사람들 글을 모아 보여 줘요.")) + "</div>";
    if (d.busy) return '<div class="muted">' + esc(t("블로그 찾는 중…")) + "</div>";
    if (d.err) return '<div class="muted">' + esc(t("블로그를 불러오지 못했어요.")) + " " + esc(d.err) + "</div>";
    if (!Array.isArray(d.items) || !d.items.length) return '<div class="muted">' + esc(t("이 곳은 블로그 글을 찾지 못했어요.")) + "</div>";
    let h = "";
    if (!ZAPP.signedIn()) h += '<div class="needlogin">' + esc(t("로그인하면 이 글들을 읽고 볼거리·맛집·팁을 요약해 드려요. 무료예요.")) + ' <button class="btn primary" type="button" data-blog-login>' + esc(t("로그인")) + "</button></div>";
    else if (d.sumBusy) h += '<div class="muted">✨ ' + esc(t("글을 읽고 요약하는 중… (10초쯤)")) + "</div>";
    else if (d.sumErr) h += '<div class="muted">' + esc(t("요약하지 못했어요.")) + " " + esc(d.sumErr) + "</div>";
    else if (d.sum && typeof d.sum === "object") {
      const S = d.sum;
      const li = (x, eat) => {
        const b = eat ? baekIn(x, opts.code) : null;
        return "<li>" + esc(x) + (b ? ' <a class="pill baek" href="' + esc(mapLink(b.name, b.addr)) + '" ' + ext + ' title="' + esc(t("중기부 지정 백년가게 (30년 넘게 이어 온 노포)")) + '">🏮 ' + esc(t("백년가게")) + "</a>" : "") + "</li>";
      };
      const part = (emoji, label, arr, eat) => Array.isArray(arr) && arr.length ? '<div class="bsum"><b>' + emoji + " " + esc(t(label)) + "</b><ul>" + arr.map((x) => li(String(x), eat)).join("") + "</ul></div>" : "";
      h += '<div class="bsumbox">' + (S.one && typeof S.one === "string" ? '<div class="bone">✨ ' + esc(S.one) + "</div>" : "") +
        part("👀", "볼거리", S.see) + part("🍽️", "먹을 곳", S.eat, true) + part("💡", "팁", S.tips) + part("⚠️", "아쉬운 점", S.warn);
      // 이 동네 백년가게 (요약에 안 나온 곳도)
      if (opts.code && baekBy && Array.isArray(baekBy[opts.code])) {
        const eats = baekBy[opts.code].filter((b) => EAT.has(b[2])).slice(0, 6);
        if (eats.length) h += '<div class="bsum"><b>🏮 ' + esc(t("이 동네 백년가게")) + '</b><div class="chips">' + eats.map((b) => '<a href="' + esc(mapLink(b[0], b[1])) + '" ' + ext + ">" + esc(b[0]) + "</a>").join("") + "</div></div>";
      }
      // 여러 글에서 꼽힌 곳 → 가고 싶은 곳에 한 번에
      const P = wantList(S);
      if (P.length) {
        h += '<div class="bsum"><b>📌 ' + esc(t(P[0].n >= 2 ? "여러 글에서 꼽힌 곳" : "글에 나온 곳")) + '</b><div class="bwant">' +
          P.map((x) => '<span class="pill">' + esc(x.name) + (x.n >= 2 ? " ×" + x.n : "") + "</span>").join("") +
          ' <button type="button" class="btn" data-bwant="' + esc(q) + '"' + (d.wantBusy ? " disabled" : "") + ">♡ " + esc(t("가고 싶은 곳에 담기")) + "</button></div>" +
          (d.wantMsg ? '<div class="muted small" role="status">' + esc(d.wantMsg) + "</div>" : "") + "</div>";
      }
      h += '<div class="muted small">' + esc(t("AI가 아래 블로그 글을 읽고 정리했어요. 숫자는 글 번호예요. 가기 전에 한 번 더 확인하세요.")) + "</div></div>";
    }
    h += '<ol class="bloglist">' + d.items.map((x) => '<li><a href="' + esc(x.link) + '" ' + ext + ">" + esc(x.title) + "</a>" +
      '<div class="muted">' + esc(x.blogger) + (x.date ? " · " + esc(x.date) : "") + (x.ad ? ' · <span class="pill">' + esc(t("협찬")) + "</span>" : "") + "</div></li>").join("") + "</ol>";
    return h;
  }

  // 담을 곳: 두 글 이상에서 꼽힌 곳, 없으면 많이 나온 3곳 (숙소는 빼요)
  function wantList(S) {
    const P = (Array.isArray(S && S.places) ? S.places : []).filter((x) => x && x.name && x.kind !== "stay");
    const many = P.filter((x) => x.n >= 2);
    return (many.length ? many : P.slice(0, 3)).slice(0, 6);
  }
  // 이름으로 네이버 장소 검색해서 좌표 (그 동네 주소일 때만)
  async function locate(base, name) {
    try {
      const j = await ZAPP.proxy("/naver/search/v1/local?display=3&query=" + encodeURIComponent((base + " " + name).slice(0, 60)));
      const town = base.split(" ").pop();
      for (const it of j.items || []) {
        const addr = String(it.roadAddress || it.address || "");
        if (town && !addr.includes(town)) continue;
        const y = +it.mapy, x = +it.mapx;
        if (y && x) return { lat: y > 1000 ? y / 1e7 : y, lng: x > 1000 ? x / 1e7 : x };
      }
    } catch (e) {}
    return null;
  }
  async function addWant(q) {
    const d = data[q];
    if (!d || !d.sum || d.wantBusy) return;
    if (!ZAPP.signedIn()) { ZAPP.openLogin(); return; }
    const base = q.replace(/\s*여행$/, "").trim().split(" ")[0]; // '의령 여행'·'의령 화정소바' → '의령' (주소에 이 낱말이 있어야 해요)
    const P = wantList(d.sum);
    d.wantBusy = true; d.wantMsg = t("장소를 찾는 중이에요…"); notify(q);
    try {
      const found = [], miss = [];
      await Promise.all(P.map(async (x) => {
        const c = await locate(base, x.name);
        if (c) found.push({ name: x.name, lat: c.lat, lng: c.lng, memo: "블로그 " + x.n + "곳에서 꼽음" /* 메모는 한국어 그대로 (앱과 같이) */ }); else miss.push(x.name);
      }));
      const n = found.length ? await ZAPP.addWant(found) : 0;
      d.wantMsg = (n ? t("{n}곳을 장소 메모 '가고 싶은 곳'에 담았어요. 폰에는 다음에 앱을 열 때 들어가요.", { n }) : t("담을 곳을 지도에서 찾지 못했어요.")) +
        (miss.length ? " " + t("못 찾은 곳: {x}", { x: miss.join(", ") }) : "");
    } catch (e) { d.wantMsg = t("담지 못했어요.") + " " + (e.message || e); }
    d.wantBusy = false; notify(q);
  }
  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-bwant]");
    if (b) { e.preventDefault(); addWant(b.dataset.bwant); return; }
    // 상세 시트 안의 블로그 '로그인' (오늘·여행 계획 화면 안은 그쪽이 처리해요)
    const l = e.target.closest(".detaildlg [data-blog-login]");
    if (l) { e.preventDefault(); const dl = l.closest("dialog"); if (dl) dl.close(); ZAPP.openLogin(); }
  });

  // 시군구 → 검색어 ('경상남도','의령군' → '의령 여행', '부산광역시','해운대구' → '부산 해운대 여행')
  function regionQuery(sido, name) {
    const s = String(sido || "").replace(/(특별자치도|특별자치시|광역시|특별시|도)$/, "").replace(/^(경상|전라|충청)(남|북)$/, (m, a, b) => a[0] + b);
    let n = String(name || "").split(" ").pop();
    const base = n.length > 2 ? n.replace(/(시|군|구)$/, "") : n;
    const metro = /광역시|특별시/.test(String(sido || "")) && /구$/.test(n);
    return ((metro ? s + " " : "") + base + " 여행").slice(0, 40);
  }

  // 일정 짜기에 넘길 '다녀온 사람들이 꼽은 곳' (로그인했을 때만, 실패하면 빈 값). 서버가 7일 저장해 둬요
  async function eats(q) {
    const d = data[q] || (data[q] = {});
    if (!d.sum && ZAPP.signedIn()) {
      try { const j = await within(ZAPP.proxy("/blogsum?q=" + encodeURIComponent(q)), 30000); d.sum = j.sum; if (j.items && j.items.length) d.items = j.items; } catch (e) { return null; }
    }
    const S = d.sum;
    if (!S || typeof S !== "object") return null;
    const clean = (a) => (Array.isArray(a) ? a.map((x) => String(x).replace(/\s*(\[\d+\])+\s*/g, " ").trim()).filter(Boolean).slice(0, 5) : []);
    return { eat: clean(S.eat), see: clean(S.see), tips: clean(S.tips), warn: clean(S.warn) };
  }

  window.ZBLOG = { load, body, regionQuery, baek, eats, areaCode, wantList, _baekIn: baekIn };
})();
