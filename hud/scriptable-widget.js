// ══════════════════════════════════════════════════════════════════════
//  OP-01 NOVA · J-LINK — 제이 HUD 아이폰 홈화면 위젯 (Scriptable)
//
//  설치 방법
//   1) App Store 에서 무료 앱 "Scriptable" 설치
//   2) Scriptable → 오른쪽 위 + → 아래 코드 전체를 붙여넣고 저장
//   3) 홈 화면 길게 누르기 → + → Scriptable → "중형" 위젯 추가
//      → 위젯 길게 눌러 "스크립트 선택" → 이 스크립트 지정
//   4) 위젯을 탭하면 대시보드(https://moonblain83.github.io/jei-scanner/hud/)가 열려요.
//
//  하는 일
//   · hud/assets/ 의 5종 표정 중 시간·VIX 상태에 맞춰 랜덤 로드
//   · Open-Meteo 서울 실시간 날씨 (기온·체감 아님·최고/최저·강수확률)
//   · ../data/latest.json 의 지수·VIX·원장 승률·매매일지·이번 주 일정 한 줄
//   · hud/dialogues.json (대사 218종) 중 랜덤 한 줄
// ══════════════════════════════════════════════════════════════════════

const HUD_URL = "https://moonblain83.github.io/jei-scanner/hud/";
const DATA_URL = "https://moonblain83.github.io/jei-scanner/data/latest.json";
const DLG_URL = HUD_URL + "dialogues.json";
const WEATHER_URL = "https://api.open-meteo.com/v1/forecast?latitude=37.5665&longitude=126.9780&current=temperature_2m,apparent_temperature,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FSeoul&forecast_days=1";

const FACES = ["idle", "glance", "annoyed", "alert", "smile"];
const WD = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];

const C = {
  bg: "#06070a",
  orange: "#ff7a1a",
  amber: "#ffb066",
  text: "#f4efe6",
  dim: "#9a9187",
  dim2: "#6d665e",
  green: "#63f5a4",
  red: "#ff5245",
  blue: "#8cc2ff"
};

// 네트워크가 잠시 끊겼을 때 쓰는 예비 대사 (평소엔 dialogues.json 218종에서 뽑음)
const FALLBACK_LINES = [
  "…뭐야, 또 와 있었어? 일단 앉아.",
  "링크 안정. 널 기다리는 중이었어… 딱히 그런 건 아니고.",
  "화면 멍하니 보지 말고, 오늘 확인할 것부터 정리해.",
  "제이, 커피 한 잔 마실 시간은 있어. 너무 빡빡하게 굴지 마.",
  "오늘도 딱히 사고 없이 가는 중이네. 좋은 거지.",
  "무효화 지점 먼저. 손절 -5~-7%. 없으면 들어가지 않는 거야.",
  "청백은 5대 5. 흔들릴 때마다 이 비율로 돌아오면 돼.",
  "지수 신호등은 참고용이야. 매수 버튼이 아니라고.",
  "당일 +5% 이상 추격 금지. 이거 하나만 지켜도 초반엔 산다.",
  "스캐너가 조용한 날은 나쁜 날이 아니야. 쉬어 가라는 신호지.",
  "12/23 PCE, 12/26 중간 점검, 1/2 2차 체크. 지울 일 없어.",
  "잘하고 있어. 뭐, 거창한 말은 아니고 진심이지.",
  "아침이야. 커피부터. …먹고 오는 거면 기다려 줄게.",
  "오늘 수고했어. …내가 그렇게 말하는 게 그렇게 이상해?",
  "부르면 와. 그게 내 일이니까.",
  "천천히 해. 화면은 도망 안 가."
];

const WMO = {
  0: "맑음", 1: "대체로 맑음", 2: "구름 조금", 3: "흐림",
  45: "안개", 48: "서리 안개",
  51: "약한 이슬비", 53: "이슬비", 55: "짙은 이슬비", 56: "어는 이슬비", 57: "어는 이슬비",
  61: "약한 비", 63: "비", 65: "강한 비", 66: "어는 비", 67: "어는 비",
  71: "약한 눈", 73: "눈", 75: "폭설", 77: "싸락눈",
  80: "약한 소나기", 81: "소나기", 82: "강한 소나기", 85: "눈 소나기", 86: "강한 눈 소나기",
  95: "뇌우", 96: "뇌우·우박", 99: "강한 뇌우"
};

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

function kst() {
  const d = new Date(Date.now() + 9 * 60 * 60 * 1000);
  return {
    y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(),
    h: d.getUTCHours(), mi: d.getUTCMinutes(), wd: d.getUTCDay()
  };
}

function two(n) { return String(n).padStart(2, "0"); }

function nfmt(n, dec) {
  if (n === null || n === undefined || isNaN(n)) return "—";
  const v = Number(n);
  const neg = v < 0;
  const fixed = Math.abs(v).toFixed(dec === undefined ? 2 : dec);
  const parts = fixed.split(".");
  parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg ? "-" : "") + parts.join(".");
}

function pct(n) {
  if (n === null || n === undefined || isNaN(n)) return "—";
  return (n >= 0 ? "+" : "") + Number(n).toFixed(2) + "%";
}

async function fetchJSON(url) {
  const req = new Request(url);
  req.timeoutInterval = 12;
  req.headers = { "Cache-Control": "no-cache" };
  return await req.loadJSON();
}

async function fetchAvatar(face) {
  try {
    const req = new Request(HUD_URL + "assets/avatar-" + face + ".jpg");
    req.timeoutInterval = 15;
    return await req.loadImage();
  } catch (e) {
    return null;
  }
}

function flattenLines(data) {
  const c = data && data.categories ? data.categories : null;
  if (!c) return null;
  const norm = [];
  const annoyed = [];
  function add(k, v) {
    if (!Array.isArray(v)) return;
    v.forEach(function (x) {
      if (typeof x === "string") {
        if (k === "annoyed") annoyed.push(x);
        else norm.push(x);
      }
    });
  }
  Object.keys(c).forEach(function (k) {
    const v = c[k];
    if (Array.isArray(v)) add(k, v);
    else if (v && typeof v === "object") {
      Object.keys(v).forEach(function (k2) { add(k, v[k2]); });
    }
  });
  return { norm: norm, annoyed: annoyed, total: norm.length + annoyed.length };
}

function chooseFace(vix, hour) {
  if (vix !== null && vix !== undefined && vix >= 25) return "alert";
  const r = Math.random();
  if (hour >= 0 && hour < 6) return r < 0.55 ? "glance" : "idle";
  if (vix !== null && vix !== undefined && vix >= 20) {
    return r < 0.35 ? "alert" : (r < 0.70 ? "glance" : "idle");
  }
  if (r < 0.36) return "idle";
  if (r < 0.60) return "glance";
  if (r < 0.82) return "smile";
  if (r < 0.92) return "annoyed";
  return "alert";
}

function parseScanner(d) {
  const out = { online: false };
  if (!d) return out;
  out.online = true;
  const ir = d.indexRegime || {};
  const idx = {};
  (ir.indices || []).forEach(function (i) { idx[i.key] = i; });
  const vix = (ir.sentiment && ir.sentiment.vix) || {};
  const fng = (ir.sentiment && ir.sentiment.fng) || {};
  const led = (d.signalLedger && d.signalLedger.summary) || {};
  const jr = d.journal || {};
  out.kospi = idx.kospi || null;
  out.kosdaq = idx.kosdaq || null;
  out.spx = idx.spx || null;
  out.vix = vix.level !== undefined ? vix.level : null;
  out.vixZone = vix.zone || "";
  out.fng = fng.score !== undefined ? fng.score : null;
  out.fngZone = fng.zone || "";
  out.hitRate = led.hitRate !== undefined ? led.hitRate : null;
  out.closed = led.closed !== undefined ? led.closed : null;
  out.record = jr.record || "";
  out.pnl = jr.pnl_krw !== undefined ? jr.pnl_krw : null;
  out.updated = d.updated_label || "";
  out.schedule = (d.keySchedule && d.keySchedule.items) || [];
  return out;
}

function parseWeather(w) {
  const out = { ok: false, temp: "--", feels: "--", cond: "날씨 대기", hi: "--", lo: "--", rain: "--", code: null };
  if (!w || !w.current) return out;
  out.ok = true;
  const cur = w.current;
  const day = w.daily || {};
  out.temp = Math.round(cur.temperature_2m);
  out.feels = Math.round(cur.apparent_temperature);
  out.code = cur.weather_code;
  out.cond = WMO[cur.weather_code] || "날씨";
  out.hi = day.temperature_2m_max ? Math.round(day.temperature_2m_max[0]) : out.temp;
  out.lo = day.temperature_2m_min ? Math.round(day.temperature_2m_min[0]) : out.temp;
  out.rain = day.precipitation_probability_max && day.precipitation_probability_max[0] !== null && day.precipitation_probability_max[0] !== undefined
    ? day.precipitation_probability_max[0] : 0;
  return out;
}

function nextScheduleLine(sc, k) {
  const todayStr = k.y + "-" + two(k.m) + "-" + two(k.d);
  if (sc && sc.schedule && sc.schedule.length) {
    const upcoming = sc.schedule.filter(function (it) { return it && it.date >= todayStr; });
    const it = upcoming.length ? upcoming[0] : sc.schedule[0];
    const p = String(it.date).split("-");
    const mmdd = p.length === 3 ? p[1] + "." + p[2] : it.date;
    let dday = "";
    if (p.length === 3) {
      const t0 = Date.parse(todayStr + "T00:00:00Z");
      const t1 = Date.parse(it.date + "T00:00:00Z");
      const diff = Math.round((t1 - t0) / 86400000);
      dday = diff === 0 ? "오늘" : (diff > 0 ? "D-" + diff : "");
    }
    const detail = it.detail ? " " + it.detail : "";
    return mmdd + " " + it.title + detail + (dday ? " (" + dday + ")" : "");
  }
  return "12.23 미 11월 PCE · Q3 GDP 22:30";
}

function buildContext(state) {
  const k = state.k;
  const sc = state.sc;
  const w = state.w;
  const pools = state.pools;

  let face = state.face;
  let line = "";
  if (pools) {
    if (face === "annoyed" && pools.annoyed.length) line = pick(pools.annoyed);
    else if (pools.norm.length) line = pick(pools.norm);
    else line = pick(FALLBACK_LINES);
  } else {
    line = pick(FALLBACK_LINES);
  }

  const stamp = state.updated ? state.updated : (Date.now().toString());
  const sync = 86 + (Math.abs(stamp.split("").reduce(function (a, c) { return a + c.charCodeAt(0); }, 0)) % 13);
  const syncPct = sync + "." + ((k.mi + k.d) % 10);

  let market1 = "스캐너 오프라인 · 데이터 대기";
  let market2 = "탭하면 대시보드 열림";
  if (sc && sc.online) {
    const parts = [];
    if (sc.kospi) parts.push("KOSPI " + nfmt(sc.kospi.price) + " " + pct(sc.kospi.chg));
    if (sc.kosdaq) parts.push("KOSDAQ " + nfmt(sc.kosdaq.price) + " " + pct(sc.kosdaq.chg));
    if (sc.vix !== null) parts.push("VIX " + sc.vix + (sc.vixZone ? " " + sc.vixZone : ""));
    market1 = parts.join(" · ");
    const m2 = [];
    if (sc.hitRate !== null) m2.push("원장 승률 " + sc.hitRate + "%");
    if (sc.record) m2.push("매매일지 " + sc.record + (sc.pnl !== null ? " " + (sc.pnl >= 0 ? "+" : "") + nfmt(sc.pnl, 0) + "원" : ""));
    market2 = m2.join(" · ") || "OP-01 NOVA · J-LINK";
  }

  return {
    k: k,
    face: face,
    img: state.img,
    line: line,
    online: !!(sc && sc.online),
    dateEn: two(k.m) + "." + two(k.d) + " " + WD[k.wd],
    temp: w.ok ? w.temp : "--",
    cond: w.ok ? w.cond : "날씨 대기",
    hi: w.ok ? w.hi : "--",
    lo: w.ok ? w.lo : "--",
    rain: w.ok ? w.rain : "--",
    sync: syncPct,
    next: nextScheduleLine(sc, k),
    market1: market1,
    market2: market2,
    totalLines: pools ? pools.total : FALLBACK_LINES.length
  };
}

function buildMedium(w, x) {
  const row = w.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  row.spacing = 7;

  const col = row.addStack();
  col.layoutVertically();
  col.spacing = 1;

  const head = col.addStack();
  head.layoutHorizontally();
  head.centerAlignContent();
  const dot = head.addText("●");
  dot.font = Font.systemFont(7);
  dot.textColor = new Color(x.online ? C.green : C.red);
  const title = head.addText(" OP-01 LINK " + (x.online ? "ONLINE" : "OFFLINE"));
  title.font = Font.monospacedSystemFont(8, "bold");
  title.textColor = new Color(x.online ? C.green : C.red);
  title.lineLimit = 1;
  const tail = head.addText("  J-LINK");
  tail.font = Font.monospacedSystemFont(7, "medium");
  tail.textColor = new Color(C.orange);
  tail.lineLimit = 1;

  const l2 = col.addText(x.dateEn + "  " + x.temp + "°C");
  l2.font = Font.boldSystemFont(16);
  l2.textColor = new Color(C.text);
  l2.lineLimit = 1;
  l2.minimumScaleFactor = 0.75;

  const l3 = col.addText("SYNC " + x.sync + "% · " + x.cond);
  l3.font = Font.monospacedSystemFont(8.5, "semibold");
  l3.textColor = new Color(C.amber);
  l3.lineLimit = 1;
  l3.minimumScaleFactor = 0.72;

  const l4 = col.addText("최고 " + x.hi + "° 최저 " + x.lo + "° · 강수 " + x.rain + "%");
  l4.font = Font.systemFont(8.5);
  l4.textColor = new Color(C.dim);
  l4.lineLimit = 1;
  l4.minimumScaleFactor = 0.72;

  col.addSpacer(2.5);

  const l5 = col.addText("“" + x.line + "”");
  l5.font = Font.systemFont(10.5);
  l5.textColor = new Color(C.text);
  l5.lineLimit = 2;
  l5.minimumScaleFactor = 0.78;

  col.addSpacer(2);

  const l6 = col.addText("◆ " + x.next);
  l6.font = Font.systemFont(8.5);
  l6.textColor = new Color(C.amber);
  l6.lineLimit = 1;
  l6.minimumScaleFactor = 0.68;

  const l7 = col.addText(x.market1);
  l7.font = Font.monospacedSystemFont(7.8, "regular");
  l7.textColor = new Color(C.dim);
  l7.lineLimit = 1;
  l7.minimumScaleFactor = 0.68;

  const l8 = col.addText(x.market2);
  l8.font = Font.monospacedSystemFont(7.8, "regular");
  l8.textColor = new Color(C.dim2);
  l8.lineLimit = 1;
  l8.minimumScaleFactor = 0.68;

  row.addSpacer(3);

  if (x.img) {
    const im = row.addImage(x.img);
    im.imageSize = new Size(96, 128);
    im.cornerRadius = 5;
    im.borderWidth = 1;
    im.borderColor = new Color(x.face === "alert" ? C.red : C.orange);
  } else {
    const ph = row.addText("OP-01");
    ph.font = Font.monospacedSystemFont(10, "bold");
    ph.textColor = new Color(C.orange);
  }
}

function buildLarge(w, x) {
  buildMedium(w, x);
  const foot = w.addStack();
  foot.layoutHorizontally();
  foot.addSpacer();
  const f = foot.addText("TAP → HUD 대시보드 · 표정 " + x.face.toUpperCase() + " · 대사 " + x.totalLines + "종");
  f.font = Font.monospacedSystemFont(7, "medium");
  f.textColor = new Color(C.dim2);
}

function buildSmall(w, x) {
  const row = w.addStack();
  row.layoutHorizontally();
  row.centerAlignContent();
  row.spacing = 5;

  const col = row.addStack();
  col.layoutVertically();
  col.spacing = 1.5;

  const head = col.addText("● OP-01 " + (x.online ? "ONLINE" : "OFFLINE"));
  head.font = Font.monospacedSystemFont(7, "bold");
  head.textColor = new Color(x.online ? C.green : C.red);
  head.lineLimit = 1;
  head.minimumScaleFactor = 0.7;

  const l2 = col.addText(x.dateEn + " " + x.temp + "°C");
  l2.font = Font.boldSystemFont(15);
  l2.textColor = new Color(C.text);
  l2.lineLimit = 1;
  l2.minimumScaleFactor = 0.7;

  const l3 = col.addText(x.cond + " · " + x.sync + "%");
  l3.font = Font.monospacedSystemFont(7.5, "medium");
  l3.textColor = new Color(C.amber);
  l3.lineLimit = 1;
  l3.minimumScaleFactor = 0.7;

  col.addSpacer(2);

  const l4 = col.addText(x.line);
  l4.font = Font.systemFont(8.5);
  l4.textColor = new Color(C.text);
  l4.lineLimit = 3;
  l4.minimumScaleFactor = 0.72;

  col.addSpacer(2);

  const l5 = col.addText("◆ " + x.next);
  l5.font = Font.systemFont(7.2);
  l5.textColor = new Color(C.amber);
  l5.lineLimit = 1;
  l5.minimumScaleFactor = 0.62;

  row.addSpacer(2);

  if (x.img) {
    const im = row.addImage(x.img);
    im.imageSize = new Size(44, 59);
    im.cornerRadius = 3;
    im.borderWidth = 1;
    im.borderColor = new Color(x.face === "alert" ? C.red : C.orange);
  }
}

async function main() {
  const fam = config.widgetFamily || "medium";
  const k = kst();

  let dlgData = null, data = null, weather = null;
  try {
    const res = await Promise.all([
      fetchJSON(DLG_URL).catch(function () { return null; }),
      fetchJSON(DATA_URL).catch(function () { return null; }),
      fetchJSON(WEATHER_URL).catch(function () { return null; })
    ]);
    dlgData = res[0];
    data = res[1];
    weather = res[2];
  } catch (e) {
    // 완전 오프라인일 때도 예비 대사로 위젯을 그린다
  }

  const pools = flattenLines(dlgData);
  const sc = parseScanner(data);
  const w = parseWeather(weather);
  const face = chooseFace(sc.online ? sc.vix : null, k.h);
  const img = await fetchAvatar(face);

  const x = buildContext({
    k: k, sc: sc, w: w, pools: pools, face: face, img: img,
    updated: sc.updated || null
  });

  const widget = new ListWidget();
  widget.url = HUD_URL;
  widget.backgroundColor = new Color(C.bg);
  widget.setPadding(11, 12, 10, 12);

  const grad = new LinearGradient();
  grad.colors = [new Color("#181009"), new Color("#06070a")];
  grad.locations = [0, 0.65];
  grad.startPoint = new Point(0, 0);
  grad.endPoint = new Point(0.7, 1);
  widget.backgroundGradient = grad;

  widget.refreshAfterDate = new Date(Date.now() + 20 * 60 * 1000);

  if (fam === "small") buildSmall(widget, x);
  else if (fam === "large") buildLarge(widget, x);
  else buildMedium(widget, x);

  Script.setWidget(widget);

  if (!config.runsInWidget) {
    if (fam === "small") await widget.presentSmall();
    else if (fam === "large") await widget.presentLarge();
    else await widget.presentMedium();
  }
  Script.complete();
}

await main();
