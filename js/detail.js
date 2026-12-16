// 바람소리 웹 · 앱 안 상세 시트 (기획서 12-01 '용두사미 6곳')
// 눌렀을 때 바로 네이버·유튜브로 나가지 않고, 먼저 새 정보 3가지 이상을 보여 줘요.
// 알고 있는 것(facts)은 바로, 나머지는 열고 나서 채워요:
//   내 위치에서 거리·운전 시간 · 이번 주말 날씨(open-meteo) · (로그인하면) 관광공사 소개·영업시간·대표 메뉴 · 근처 가 볼 곳
// 앱 lib/widgets/place_detail.dart 와 같은 모양이에요.
(function () {
  const Z = window.ZI18N, t = Z.t;
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const ext = 'target="_blank" rel="noopener"';
  const common = "MobileOS=ETC&MobileApp=BaramSori&_type=json&pageNo=1";
  const rad = (d) => (d * Math.PI) / 180;
  function distKm(a, b, c, d) {
    const x = rad(d - b) * Math.cos(rad((a + c) / 2)), y = rad(c - a);
    return Math.sqrt(x * x + y * y) * 6371;
  }
  // 앱 estimateDriveMin 과 같은 어림: 가까우면 시내 속도, 멀면 고속도로 속도
  const driveMin = (km) => Math.max(5, Math.round((km * 1.3) / (km < 20 ? 30 : km < 80 ? 55 : 75) * 60));
  const kmTxt = (km) => (km < 10 ? km.toFixed(1) : String(Math.round(km)));
  const itemsOf = (j) => {
    const v = j && j.response && j.response.body && j.response.body.items && j.response.body.items.item;
    return Array.isArray(v) ? v : v ? [v] : [];
  };
  const clean = (v) => String(v == null ? "" : v).replace(/<br\s*\/?>/gi, " ").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  const firstSentences = (s, n) => s.split(/(?<=[.!?다요])\s+/).slice(0, n || 3).join(" ").trim();
  const signed = () => !!(window.ZAPP && ZAPP.signedIn && ZAPP.signedIn());
  const proxy = (p) => ZAPP.proxy(p);

  /** '11:00~21:00' 같은 글에서 지금 열려 있는지 (못 읽으면 null) */
  function openNow(hours, now) {
    const m = /(\d{1,2}):(\d{2})\s*[~∼\-–]\s*(?:익일\s*)?(\d{1,2}):(\d{2})/.exec(hours || "");
    if (!m) return null;
    const a = +m[1] * 60 + +m[2];
    let b = +m[3] * 60 + +m[4];
    const k = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
    const tm = k.getHours() * 60 + k.getMinutes();
    if (b <= a) b += 1440;
    return (tm >= a && tm < b) || (tm + 1440 >= a && tm + 1440 < b);
  }

  /** 이번 토요일(주말이면 오늘) 날씨 한 줄 — open-meteo 7일 예보 */
  async function weekendLine(lat, lng) {
    const u = "https://api.open-meteo.com/v1/forecast?latitude=" + lat.toFixed(3) + "&longitude=" + lng.toFixed(3) +
      "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=8";
    const j = await (await fetch(u)).json();
    const d = j.daily;
    if (!d || !d.time) return null;
    const now = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
    const wd = now.getDay(); // 0 일 6 토
    const add = wd === 0 || wd === 6 ? 0 : 6 - wd;
    const i = Math.min(add, d.time.length - 1);
    const code = d.weather_code[i], pop = d.precipitation_probability_max[i] || 0;
    const sky = code <= 1 ? t("맑음") : code <= 3 ? t("구름") : code >= 71 && code <= 86 && code !== 80 && code !== 81 && code !== 82 ? t("눈") : code >= 51 ? t("비") : t("흐림");
    const fit = code >= 51 || pop >= 60 ? t("바깥은 아쉬워요") : code <= 1 ? t("나가기 좋아요") : t("다닐 만해요");
    const label = add === 0 ? t("오늘") : t("이번 토요일");
    return label + " " + sky + " · " + Math.round(d.temperature_2m_min[i]) + "~" + Math.round(d.temperature_2m_max[i]) + "°" + (pop ? " · ☂ " + pop + "%" : "") + " — " + fit;
  }

  /** 관광공사에서 이름으로 찾아 소개·영업시간·쉬는 날·대표 메뉴 (로그인한 사람만, 바람소리 서버 통해) */
  async function tourInfo(name, addr, around, type) {
    const kw = name.replace(/\(.*?\)/g, "").trim();
    const j = await proxy("/datago/B551011/KorService2/searchKeyword2?" + common + "&numOfRows=20&arrange=O&keyword=" + encodeURIComponent(kw) + (type ? "&contentTypeId=" + type : ""));
    const items = itemsOf(j);
    if (!items.length) return null;
    const head = (addr || "").split(" ").slice(0, 2).join(" ");
    const nk = kw.replace(/\s/g, "");
    const score = (m) => {
      let s = 0;
      const tt = String(m.title || "").replace(/\s/g, "");
      if (tt === nk) s += 4;
      if (tt.includes(nk)) s += 2;
      if (head && String(m.addr1 || "").startsWith(head)) s += 3;
      if (around && +m.mapy && distKm(around[0], around[1], +m.mapy, +m.mapx) < 40) s += 3;
      return s;
    };
    items.sort((a, b) => score(b) - score(a));
    const best = items[0];
    if (score(best) < (head || around ? 4 : 2)) return null;
    const id = best.contentid, ct = best.contenttypeid;
    const [c, i] = await Promise.all([
      proxy("/datago/B551011/KorService2/detailCommon2?" + common + "&contentId=" + id).then(itemsOf).catch(() => []),
      proxy("/datago/B551011/KorService2/detailIntro2?" + common + "&contentId=" + id + "&contentTypeId=" + ct).then(itemsOf).catch(() => []),
    ]);
    const cm = c[0] || {}, im = i[0] || {};
    const pick = (keys) => { for (const k of keys) { const v = clean(im[k]); if (v) return v; } return ""; };
    return {
      lat: +best.mapy || null, lng: +best.mapx || null,
      overview: clean(cm.overview),
      tel: clean(cm.tel) || pick(["infocenterfood", "infocenter", "infocenterculture", "infocentershopping", "infocenterleports"]),
      hours: pick(["opentimefood", "usetime", "usetimeculture", "opentime", "usetimeleports", "playtime", "usetimefestival"]),
      rest: pick(["restdatefood", "restdate", "restdateculture", "restdateshopping", "restdateleports"]),
      menu: [...new Set([pick(["firstmenu"]), pick(["treatmenu"])].filter(Boolean))].join(" · "),
    };
  }

  async function nearSights(lat, lng, skip) {
    const j = await proxy("/datago/B551011/KorService2/locationBasedList2?" + common + "&numOfRows=6&arrange=E&mapX=" + lng.toFixed(6) + "&mapY=" + lat.toFixed(6) + "&radius=6000&contentTypeId=12");
    return itemsOf(j).filter((m) => +m.mapy && !String(m.title).includes(skip)).slice(0, 2)
      .map((m) => ({ title: String(m.title).trim(), km: distKm(lat, lng, +m.mapy, +m.mapx) }));
  }

  async function locateByName(q) {
    try {
      const j = await proxy("/naver/search/v1/local?display=1&query=" + encodeURIComponent(q.slice(0, 60)));
      const it = (j.items || [])[0];
      const y = it && +it.mapy, x = it && +it.mapx;
      if (y && x) return [y > 1000 ? y / 1e7 : y, x > 1000 ? x / 1e7 : x];
    } catch (e) {}
    return null;
  }

  let dlg = null;
  function shell() {
    if (dlg) return dlg;
    dlg = document.createElement("dialog");
    dlg.className = "dlg detaildlg";
    dlg.setAttribute("aria-labelledby", "detailT");
    document.body.appendChild(dlg);
    dlg.addEventListener("click", (e) => {
      if (e.target === dlg) dlg.close(); // 바깥 누르면 닫기
      const b = e.target.closest("[data-dact]");
      if (b && dlg._acts && dlg._acts[+b.dataset.dact]) { e.preventDefault(); const f = dlg._acts[+b.dataset.dact]; dlg.close(); f(); }
      if (e.target.closest("[data-dblog]") && dlg._blog) { e.preventDefault(); dlg._blog(); return; }
      const sub = e.target.closest("[data-dsub]");
      if (sub && dlg._subs && dlg._subs[+sub.dataset.dsub]) { e.preventDefault(); open(dlg._subs[+sub.dataset.dsub]); }
    });
    return dlg;
  }
  const row = (i, txt, strong) => '<div class="drow"><span aria-hidden="true">' + i + '</span><div' + (strong ? ' style="font-weight:800"' : "") + ">" + esc(txt) + "</div></div>";

  /**
   * opts: { title, emoji, sub, facts:[[icon,text]], lat, lng, addr, query, around:[lat,lng],
   *         tour(bool,기본 true), tourType, weather(기본 true), nearby(기본 true),
   *         primary:{label, run}, links:[{label, href}], spots: async () => [{title, sub, opts}],
   *         blog: '의령 화정소바' (다녀온 사람들 블로그 검색어), blogCode: 시군구 코드 }
   */
  function open(o) {
    const d = shell();
    const st = { pos: o.lat && o.lng ? [o.lat, o.lng] : null, dist: "", wx: "", info: null, near: [], spots: null, busy: true };
    d._acts = []; d._subs = [];
    const draw = () => {
      d._acts = []; d._subs = [];
      let h = '<div class="detailbox"><div class="dhead"><span class="demoji" aria-hidden="true">' + esc(o.emoji || "📍") + '</span><div><h2 id="detailT">' + esc(o.title) + "</h2>" +
        (o.sub ? '<div class="muted">' + esc(o.sub) + "</div>" : "") + '</div><button type="button" class="dclose" aria-label="' + esc(t("닫기")) + '" onclick="this.closest(\'dialog\').close()">✕</button></div>';
      for (const [i, x, s] of o.facts || []) h += row(i, x, s);
      if (st.dist) h += row("🚗", st.dist);
      if (st.wx) h += row("🌤️", st.wx);
      const I = st.info;
      if (I && I.hours) { const on = openNow(I.hours, new Date()); h += row("🕘", (on == null ? "" : on ? t("지금 영업 중") + " · " : t("지금은 닫혀 있어요") + " · ") + I.hours, on === true); }
      if (I && I.rest) h += row("📅", t("쉬는 날 {x}", { x: I.rest }));
      if (I && I.menu) h += row("🍽️", t("대표 메뉴 {x}", { x: I.menu }));
      if (I && I.tel) h += row("📞", I.tel);
      if (I && I.overview) h += '<h3 class="dsec">' + esc(t("이곳 이야기")) + '</h3><p class="dstory">' + esc(firstSentences(I.overview, 3)) + "</p>";
      if (st.spots) {
        h += '<h3 class="dsec">' + esc(t("가까운 곳")) + "</h3>";
        if (!st.spots.length) h += row("🔎", t("관광공사 자료에선 딱 맞는 곳을 못 찾았어요. 아래 지도 검색으로 이어서 볼 수 있어요."));
        for (const s of st.spots) { d._subs.push(s.opts); h += '<button type="button" class="dspot" data-dsub="' + (d._subs.length - 1) + '"><b>' + esc(s.title) + '</b><span class="muted">' + esc(s.sub) + "</span><span aria-hidden=\"true\">›</span></button>"; }
      }
      if (st.near.length) {
        h += '<h3 class="dsec">' + esc(t("근처에 함께 갈 곳")) + "</h3>";
        for (const n of st.near) h += row("🌿", n.title + " · " + kmTxt(n.km) + "km");
      }
      if (o.blog && window.ZBLOG) {
        h += '<h3 class="dsec">📝 ' + esc(t("다녀온 사람들 블로그")) + "</h3>";
        h += st.blog ? '<div class="blogbox">' + ZBLOG.body(o.blog, { code: o.blogCode }) + "</div>" : '<div class="chips"><button type="button" data-dblog>' + esc(t("블로그 보기")) + "</button></div>";
      }
      if (st.busy) h += '<div class="muted dbusy">' + esc(t("더 찾아보는 중…")) + "</div>";
      if (!signed() && o.tour !== false && !st.busy && !I) h += '<div class="muted dbusy">' + esc(t("로그인하면 영업시간·대표 메뉴·이야기까지 보여요.")) + "</div>";
      h += '<div class="dacts">';
      if (o.primary) { d._acts.push(() => o.primary.run(st.pos)); h += '<button type="button" class="btn primary" data-dact="' + (d._acts.length - 1) + '">' + esc(o.primary.label) + "</button>"; }
      for (const l of o.links || []) h += '<a class="btn" href="' + esc(l.href) + '" ' + ext + ">" + esc(l.label) + "</a>";
      if (st.pos) h += '<a class="btn" href="https://map.naver.com/p/directions/-/' + st.pos[1] + "," + st.pos[0] + "," + encodeURIComponent(o.title) + ',,/-/car" ' + ext + ">🚗 " + esc(t("길찾기")) + "</a>";
      if (o.map !== false) h += '<a class="btn" href="https://map.naver.com/p/search/' + encodeURIComponent(o.query || o.title) + '" ' + ext + ">🗺️ " + esc(t("지도에서 보기")) + "</a>";
      h += "</div></div>";
      d.innerHTML = h;
    };
    draw();
    if (!d.open) d.showModal();
    const token = (d._token = {});
    const set = (f) => { if (d._token !== token) return; f(); draw(); };
    d._blog = o.blog && window.ZBLOG ? () => { st.blog = true; draw(); ZBLOG.baek(); ZBLOG.load(o.blog, () => { if (d._token === token && d.open) draw(); }); } : null;
    const here = window.ZLOC && ZLOC.cur;
    (async () => {
      const jobs = [];
      if (o.spots) jobs.push(o.spots().then((v) => set(() => (st.spots = v))).catch(() => set(() => (st.spots = []))));
      if (o.tour !== false && signed()) {
        jobs.push(tourInfo(o.title, o.addr, o.around || st.pos, o.tourType).then((v) => set(() => {
          st.info = v;
          if (!st.pos && v && v.lat) st.pos = [v.lat, v.lng];
        })).catch(() => {}));
      }
      if (!st.pos && o.locate !== false && signed()) {
        const p = await locateByName(o.query || o.title);
        if (p && (!o.around || distKm(o.around[0], o.around[1], p[0], p[1]) < 40)) set(() => (st.pos = p));
      }
      await Promise.all(jobs);
      const p = st.pos || o.wxAt;
      const more = [];
      if (st.pos && here && here.src !== "default") {
        const km = distKm(here.lat, here.lng, st.pos[0], st.pos[1]);
        set(() => (st.dist = km < 1.5 ? t("내 위치에서 걸어서 {n}분", { n: Math.max(1, Math.round(km * 15)) }) : t("내 위치에서 약 {km}km · 차로 {n}분쯤", { km: kmTxt(km), n: driveMin(km) })));
      }
      if (p && o.weather !== false) more.push(weekendLine(p[0], p[1]).then((v) => set(() => (st.wx = v || ""))).catch(() => {}));
      if (st.pos && o.nearby !== false && signed()) more.push(nearSights(st.pos[0], st.pos[1], o.title).then((v) => set(() => (st.near = v))).catch(() => {}));
      await Promise.all(more);
      set(() => (st.busy = false));
    })();
  }

  window.ZDETAIL = { open, distKm, driveMin, kmTxt, openNow, firstSentences, signed, proxy, itemsOf, common };
})();
