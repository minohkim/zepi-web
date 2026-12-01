// 바람소리 웹 · 오늘 밤 하늘 별 카드 (기획서 12-01) — 앱 lib/services/night_sky.dart 를 옮겨 왔어요.
// 지금 보이는 가장 밝은 것 · 한 줄 설명 · 몇 시까지 · 별 보기 점수 · 달 · 유성우 · 계절 별자리
(function () {
  const A = () => window.Astronomy;
  const STARS = [
    ["시리우스", 6.752, -16.716, -1.46], ["카노푸스", 6.399, -52.696, -0.74], ["아르크투루스", 14.261, 19.182, -0.05],
    ["베가", 18.616, 38.784, 0.03, "직녀성"], ["카펠라", 5.278, 45.998, 0.08], ["리겔", 5.242, -8.202, 0.13],
    ["프로키온", 7.655, 5.225, 0.34], ["베텔게우스", 5.919, 7.407, 0.5], ["알타이르", 19.846, 8.868, 0.77, "견우성"],
    ["알데바란", 4.599, 16.509, 0.85], ["안타레스", 16.49, -26.432, 0.96], ["스피카", 13.42, -11.161, 0.97],
    ["폴룩스", 7.755, 28.026, 1.14], ["포말하우트", 22.961, -29.622, 1.16], ["데네브", 20.69, 45.28, 1.25],
    ["레굴루스", 10.14, 11.967, 1.35], ["아다라", 6.977, -28.972, 1.5],
  ];
  const LINES = {
    금성: "별보다 훨씬 밝은 점이 보이면 금성이에요", 목성: "흔들림 없이 밝게 빛나요", 화성: "붉은빛이 돌아요", 토성: "노란빛으로 은은해요",
    수성: "해 가까이 낮게, 잠깐만 보여요", 달: "오늘 달 모양을 한번 봐 두세요",
    시리우스: "밤하늘에서 가장 밝은 별, 반짝반짝 색이 바뀌어요", 베텔게우스: "오리온 어깨의 붉은 별이에요", 리겔: "오리온 발끝의 푸르스름한 별이에요",
    카펠라: "노란빛 별, 겨울밤 머리 위에서 빛나요", 알데바란: "황소의 붉은 눈이에요", 프로키온: "작은개자리의 밝은 별이에요", 폴룩스: "쌍둥이 형제 중 더 밝은 별이에요",
    아르크투루스: "주황빛, 봄밤 동쪽에서 먼저 떠요", 스피카: "봄밤 남쪽의 하얀 별이에요", 레굴루스: "사자의 심장이에요", 베가: "여름밤 머리 위, 직녀성이에요",
    알타이르: "은하수 건너편 견우성이에요", 데네브: "백조자리 꼬리의 별이에요", 안타레스: "전갈의 붉은 심장이에요", 포말하우트: "가을밤 남쪽 낮게 홀로 빛나요",
  };
  const PLANETS = [["Venus", "금성"], ["Jupiter", "목성"], ["Mars", "화성"], ["Saturn", "토성"], ["Mercury", "수성"]];
  const DIR8 = ["북", "북동", "동", "동남", "남", "남서", "서", "북서"];
  const dir8 = (az) => DIR8[Math.round((((az % 360) + 360) % 360) / 45) % 8];
  const heightWord = (alt) => (alt < 20 ? "낮은" : alt < 50 ? "중간" : "높은");

  function hor(t, obs, body) {
    const a = A(), eq = a.Equator(body, t, obs, true, true);
    return { h: a.Horizon(t, obs, eq.ra, eq.dec, "normal"), eq };
  }
  const sunAlt = (t, obs) => hor(t, obs, A().Body.Sun).h.altitude;
  const isDark = (t, lat, lng) => !!A() && sunAlt(t, new (A().Observer)(lat, lng, 0)) <= -6;
  function sep(ra1, dec1, ra2, dec2) {
    const r = (d) => (d * Math.PI) / 180;
    const c = Math.sin(r(dec1)) * Math.sin(r(dec2)) + Math.cos(r(dec1)) * Math.cos(r(dec2)) * Math.cos(r((ra1 - ra2) * 15));
    return (Math.acos(Math.max(-1, Math.min(1, c))) * 180) / Math.PI;
  }

  /** 지금 보이는 밝은 것들 (밝은 순). 보름 ±3일이면 별은 빼요 */
  function things(t, lat, lng) {
    const a = A();
    if (!a) return [];
    const obs = new a.Observer(lat, lng, 0), out = [];
    const sun = hor(t, obs, a.Body.Sun).eq;
    for (const [b, name] of PLANETS) {
      const { h, eq } = hor(t, obs, a.Body[b]);
      if (sep(eq.ra, eq.dec, sun.ra, sun.dec) < 12 || h.altitude < 5) continue;
      out.push({ name, kind: "planet", mag: a.Illumination(a.Body[b], t).mag, alt: h.altitude, az: h.azimuth });
    }
    const m = hor(t, obs, a.Body.Moon).h, ill = a.Illumination(a.Body.Moon, t).phase_fraction;
    const phase = a.MoonPhase(t); // 0 삭 · 180 망
    if (m.altitude >= 5 && ill > 0.03) out.push({ name: "달", kind: "moon", mag: -12.7 + (1 - ill) * 8, alt: m.altitude, az: m.azimuth });
    if (Math.abs(phase - 180) > 36) { // 보름 ±3일(약 ±36°)이 아니면 별도
      for (const [name, ra, dec, mag, alias] of STARS) {
        const h = a.Horizon(t, obs, ra, dec, "normal");
        if (h.altitude >= 8) out.push({ name, alias: alias || "", kind: "star", mag, alt: h.altitude, az: h.azimuth });
      }
    }
    out.sort((x, y) => x.mag - y.mag);
    return out;
  }
  function pick(all) {
    const noMoon = all.filter((x) => x.kind !== "moon");
    if (!noMoon.length) return null;
    const rest = noMoon.slice(1);
    return { main: noMoon[0], also: [...all.filter((x) => x.kind === "moon"), ...rest.filter((x) => x.kind === "planet"), ...rest.filter((x) => x.kind === "star")].slice(0, 2) };
  }
  /** 고도 5° 아래로 지거나 하늘이 밝아지기 전 마지막 시각 */
  function visibleUntil(name, from, lat, lng) {
    const a = A(), obs = new a.Observer(lat, lng, 0);
    const pl = PLANETS.find((p) => p[1] === name), st = STARS.find((s) => s[0] === name);
    const alt = (tm) => (name === "달" ? hor(tm, obs, a.Body.Moon).h.altitude : pl ? hor(tm, obs, a.Body[pl[0]]).h.altitude : st ? a.Horizon(tm, obs, st[1], st[2], "normal").altitude : -90);
    let last = from;
    for (let m = 5; m <= 14 * 60; m += 5) {
      const n = new Date(from.getTime() + m * 60e3);
      if (alt(n) < 5 || sunAlt(n, obs) > -6) return { at: last, sunrise: sunAlt(n, obs) > -6 };
      last = n;
    }
    return { at: last, sunrise: false };
  }
  /** 0~100 별 보기 점수 — code: open-meteo weather_code, pop: 강수확률 */
  function score({ code, pop, humidity, pm25, moonLit, moonUp, urban }) {
    let s = 100;
    const why = [];
    if (pop >= 60 || (code >= 51 && code !== 45 && code !== 48)) { s -= 80; why.push("비·눈 예보"); }
    else if (code === 3 || code === 45 || code === 48) { s -= 65; why.push("흐림"); }
    else if (code === 2) { s -= 35; why.push("구름 많음"); }
    else if (pop >= 20) { s -= 15; why.push("비 소식 조금"); }
    else why.push("맑음");
    if (moonUp && moonLit > 0.2) { s -= 35 * moonLit; why.push("달빛 " + Math.round(moonLit * 100) + "%"); } else why.push("달 없는 하늘");
    if (pm25 != null && pm25 > 35) { s -= pm25 > 75 ? 20 : 10; why.push("미세먼지"); }
    if (humidity != null && humidity >= 85) { s -= 8; why.push("습해서 뿌예요"); }
    s -= urban >= 1 ? 15 : urban > 0 ? 7 : 0;
    const v = Math.max(0, Math.min(100, Math.round(s)));
    return { score: v, word: v >= 75 ? "좋음" : v >= 50 ? "괜찮음" : v >= 30 ? "아쉬움" : "어려움", why };
  }
  const SHOWERS = [
    ["쌍둥이자리 유성우", "2026-12-14", 120, "동쪽 높이 쌍둥이자리 근처", "자정 넘어 새벽 2시쯤"],
    ["사분의자리 유성우", "2027-01-04", 80, "북동쪽 하늘", "새벽 4~6시"],
    ["거문고자리 유성우", "2027-04-22", 18, "동쪽, 직녀성 근처", "자정 넘어 새벽"],
    ["물병자리 에타 유성우", "2027-05-06", 40, "동남쪽 낮은 하늘", "해 뜨기 전 1~2시간"],
    ["페르세우스자리 유성우", "2027-08-13", 100, "북동쪽 하늘", "자정 넘어 새벽"],
    ["오리온자리 유성우", "2027-10-21", 20, "동쪽, 오리온 근처", "자정 넘어 새벽"],
    ["쌍둥이자리 유성우", "2027-12-14", 120, "동쪽 높이 쌍둥이자리 근처", "자정 넘어 새벽 2시쯤"],
  ];
  /** k: {y,m,d,h} 서울 시각. 극대 3일 전 밤부터 그날 밤까지 */
  function meteorNear(k) {
    const night = Date.UTC(k.y, k.m - 1, k.d) - (k.h < 6 ? 864e5 : 0);
    for (const [name, peak, perHour, where, best] of SHOWERS) {
      const [y, m, d] = peak.split("-").map(Number);
      const eve = Math.round((Date.UTC(y, m - 1, d) - night) / 864e5) - 1;
      if (eve >= -1 && eve <= 3) return { name, perHour, where, best, days: Math.max(0, eve) };
    }
    return null;
  }
  function season(m) {
    if (m === 12 || m <= 2) return { name: "오리온자리", emoji: "🏹", story: ["겨울밤 남쪽 하늘의 사냥꾼이에요.", "나란히 선 별 셋이 사냥꾼의 허리띠예요.", "왼쪽 어깨의 붉은 별 베텔게우스는 늙은 별이에요."], find: "저녁 8시쯤 동남쪽, 나란히 놓인 밝은 별 세 개를 찾으세요." };
    if (m <= 5) return { name: "북두칠성", emoji: "🥄", story: ["국자 모양 일곱 별, 큰곰자리의 꼬리예요.", "국자 끝 두 별을 다섯 배 이으면 북극성이에요.", "옛사람들은 이 별로 길과 계절을 읽었어요."], find: "저녁 북쪽 높이, 국자를 거꾸로 든 모양을 찾으세요." };
    if (m <= 8) return { name: "백조자리", emoji: "🦢", story: ["은하수 위를 나는 커다란 십자가 모양이에요.", "꼬리 별 데네브는 여름의 대삼각형 한 꼭짓점이에요.", "맑은 시골 하늘이면 백조가 은하수를 따라 날아요."], find: "밤 10시쯤 머리 위, 십자 모양을 찾으세요." };
    return { name: "페가수스자리", emoji: "🐎", story: ["하늘을 나는 말의 몸통이 커다란 네모예요.", "가을 하늘의 네모라고 불러요.", "네모 옆으로 안드로메다 은하가 희미하게 보여요."], find: "저녁 남쪽 높이, 큰 네모를 찾으세요." };
  }
  window.ZNIGHT = { things, pick, visibleUntil, score, meteorNear, season, isDark, dir8, heightWord, LINES, where: (x) => dir8(x.az) + "쪽 " + heightWord(x.alt) + " 하늘" };
})();
