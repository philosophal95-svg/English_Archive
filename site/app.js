"use strict";
const $ = (s) => document.querySelector(s);
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const attr = esc;
const paths = {
  book: "M3 4q5-2 9 1 4-3 9-1v15q-5-2-9 1-4-3-9-1z M12 5v15",
  home: "M3 11l9-8 9 8 M5 10v10h5v-6h4v6h5V10",
  tv: "M3 6h18v13H3z M9 22h6 M8 2l4 4 4-4",
  film: "M3 5h18v15H3z M3 10h18 M7 5l-3 5 M13 5l-3 5 M19 5l-3 5",
  words: "M3 18l5-13 5 13 M5 14h6 M15 10h6v8 M21 13q-9-1-5 5 3 2 5-2",
  chat: "M3 4h15v11H9l-5 4v-4H3z M20 9h2v12l-5-3h-5",
  globe:
    "M2 12h20 M12 2c-7 5-7 15 0 20 7-5 7-15 0-20 M22 12a10 10 0 1 1-20 0a10 10 0 1 1 20 0",
  nuance: "M4 5h16v11H9l-5 4z M8 9h8 M8 12h5",
  humor: "M3 5q9 3 18-1v8q-1 7-9 10-9-4-9-12z M7 10h2 M15 10h2 M8 14q4 4 8-1",
  tree: "M10 2h5v5h-5z M12 7v5 M5 12h14 M5 12v4 M19 12v4 M2 16h6v5H2z M16 16h6v5h-6z",
  phones: "M3 14v-3a9 9 0 0 1 18 0v3 M3 13h4v8H3z M17 13h4v8h-4z",
  grammar: "M3 4h18v16H3z M7 8h10 M7 12h7 M7 16h9",
  mic: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0 M12 18v4 M8 22h8",
  review: "M3 5v6h6 M4 10a8 8 0 1 1 1 8",
  search: "M16 16l5 5 M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0",
  sun: "M16 12a4 4 0 1 1-8 0a4 4 0 1 1 8 0 M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2",
  moon: "M19 16a9 9 0 0 1-11-12A9 9 0 1 0 19 16z",
  menu: "M3 6h18 M3 12h18 M3 18h18",
  arrow: "M4 12h15 M13 6l6 6-6 6",
  next: "M8 5l7 7-7 7",
  volume: "M3 9h4l5-5v16l-5-5H3z M16 9q3 3 0 6 M19 6q6 6 0 12",
  star: "M12 2l3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1z",
  check: "M4 12l5 5L20 6",
  bookmark: "M6 3h12v18l-6-4-6 4z",
  layers: "M2 8l10-6 10 6-10 6z M2 13l10 6 10-6 M2 17l10 6 10-6",
};
const icon = (n) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' +
  paths[n] +
  '"/></svg>';
const menus = [
  ["home", "Home", "home"],
  ["series", "TV Series", "tv"],
  ["episodes", "Episodes", "film"],
  ["vocabulary", "Vocabulary", "words", ["vocabulary"]],
  [
    "expressions",
    "Idioms & Expressions",
    "chat",
    ["idiom", "expression", "collocation", "phrasal-verb"],
  ],
  ["culture", "Cultural Background", "globe", ["culture"]],
  ["pragmatics", "Nuance & Pragmatics", "nuance", ["pragmatics"]],
  ["humor", "Humor & Sexual Innuendo", "humor", ["humor"]],
  [
    "morphology",
    "Morphology & Etymology",
    "tree",
    ["prefix", "suffix", "root", "morphology"],
  ],
  ["listening", "Listening & Phonetics", "phones", ["pronunciation"]],
  ["grammar", "Grammar & Syntax", "grammar", ["grammar"]],
  ["speaking", "Speaking Practice", "mic", ["speaking"]],
  ["review", "Review", "review"],
];
let library,
  episodes,
  senses,
  cardNo = 0,
  flipped = false,
  reviewFilter = "saved",
  formAnswers = {};
let state = {
  done: [],
  saved: [],
  review: [],
  known: [],
  theme: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
};
try {
  const saved = JSON.parse(localStorage.getItem("margin-notes-v1")) || {};
  for (const k of ["done", "saved", "review", "known"])
    if (Array.isArray(saved[k]))
      state[k] = saved[k].filter((s) => typeof s === "string");
  if (["dark", "light"].includes(saved.theme)) state.theme = saved.theme;
} catch {}
const save = () => {
  try {
    localStorage.setItem("margin-notes-v1", JSON.stringify(state));
  } catch {
    notify("이 브라우저에서는 현재 세션에만 저장됩니다.");
  }
};
const url = (...parts) => "#" + parts.map(encodeURIComponent).join("/");
function route() {
  try {
    return (location.hash.slice(1) || "home")
      .split("/")
      .map(decodeURIComponent);
  } catch {
    return ["home"];
  }
}
const label = (s, e) =>
  "S" + String(s).padStart(2, "0") + " · E" + String(e).padStart(2, "0");
const short = (d) => label(d.season, d.episode);
const seriesName = (d) => library.series.find((s) => s.id === d.series).title;
const subtitle = (h, p) =>
  "<h1>" + esc(h) + '</h1><p class="sub">' + esc(p) + "</p>";
const link = (href, t, cls = "") =>
  '<a href="' + attr(href) + '" class="' + attr(cls) + '">' + t + "</a>";
const button = (op, v, t, cls = "btn", label = "") =>
  '<button class="' +
  cls +
  '" data-op="' +
  op +
  '" data-v="' +
  attr(v) +
  (label ? '" aria-label="' + attr(label) + '" title="' + attr(label) : "") +
  (op === "saved" || op === "review"
    ? '" aria-pressed="' + state[op].includes(v)
    : "") +
  '">' +
  t +
  "</button>";
const tts = (t) =>
  button("audio", t, icon("volume") + "<span>미국식 합성 음성</span>");
const inCat = (i, cat) => cat?.[3]?.includes(i.kind);
const captionMenu = ["word-index", "자막 전체 어휘"];
const catOf = (i) =>
  i.kind === "caption-word" ? captionMenu : menus.find((m) => inCat(i, m));
const lexicalKinds = new Set([
  "expression",
  "idiom",
  "phrasal-verb",
  "collocation",
  "culture",
]);
function listedInCategory(item, menu, episodeId = "") {
  if (inCat(item, menu)) return true;
  if (menu?.[0] === "vocabulary" && item.kind === "caption-word") {
    const occurrences = library.index[item.key];
    return episodeId
      ? occurrences.some((o) => o.episode === episodeId && !o.coveredByLesson)
      : !occurrences.some((o) => o.coveredByLesson);
  }
  if (menu?.[0] !== "vocabulary" || !lexicalKinds.has(item.kind)) return false;
  return library.index[item.key].some(
    (o) =>
      o.lexical_target &&
      o.attestation === "episode" &&
      (!episodeId || o.episode === episodeId),
  );
}
const scopes = {
  theme: "주제 연습",
  episode: "회차 본문·발췌문",
  title: "제목 어휘",
  synopsis: "줄거리 출처 확인",
  series: "작품 소개 어휘",
};
const empty = (s) => '<p class="empty">' + esc(s) + "</p>";
const overviewText = (d) =>
  [d.overview.ko, d.overview.en, d.overview.situation, d.overview.characters]
    .filter(Boolean)
    .join(" ");
let timer;
function notify(msg) {
  $("#notice").textContent = msg;
  clearTimeout(timer);
  timer = setTimeout(() => ($("#notice").textContent = ""), 4200);
}
function applyTheme() {
  document.documentElement.dataset.theme = state.theme;
  document.querySelector('meta[name="theme-color"]').content =
    state.theme === "dark" ? "#101c30" : "#f8fbff";
  $("#theme").innerHTML = icon(state.theme === "dark" ? "sun" : "moon");
  $("#theme").title = state.theme === "dark" ? "라이트 모드" : "다크 모드";
}
function nav(active) {
  $("#nav").innerHTML = menus
    .map(
      ([k, t, ic], i) =>
        (i === 0
          ? "<p>Workspace</p>"
          : i === 3
            ? "<p>Study library</p>"
            : i === 11
              ? "<p>Practice</p>"
              : "") +
        '<a href="' +
        url(k) +
        '" ' +
        (k === active ? 'class="active" aria-current="page"' : "") +
        ">" +
        icon(ic) +
        esc(t) +
        "</a>",
    )
    .join("");
}
function tiles(entries) {
  return (
    '<div class="grid">' +
    entries
      .map((m) =>
        link(
          url(m[0]),
          '<div class="topline"><span class="tile-icon">' +
            icon(m[2]) +
            "</span>" +
            icon("next") +
            "</div><div><h3>" +
            esc(m[1]) +
            "</h3><small>" +
            senses.filter((i) => listedInCategory(i, m)).length +
            "개 학습 항목</small></div>",
          "card",
        ),
      )
      .join("") +
    "</div>"
  );
}
function episodeRow(id, d) {
  return (
    '<div class="row"><span class="episode-thumb">' +
    icon("film") +
    "</span><div><small>" +
    esc(seriesName(d)) +
    " · " +
    short(d) +
    "</small><br>" +
    link(url("episode", id), "<strong>" + esc(d.title) + "</strong>") +
    "</div>" +
    link(
      url("episode", id),
      '<span aria-label="에피소드 열기">' + icon("next") + "</span>",
      "last",
    ) +
    "</div>"
  );
}
function home() {
  const [id, d] =
    episodes.find(([id]) => !state.done.includes(id)) || episodes[0];
  const pilot =
    episodes.find(([id]) => id === "2-broke-girls-s01e01") || episodes[0];
  const focus = senses.find((i) => i.lemma === "broke") || senses[0],
    done = episodes.filter(([id]) => state.done.includes(id)).length;
  return (
    subtitle(
      "The study desk",
      "드라마 한 편에서 시작하는 나만의 영어 학습 아카이브.",
    ) +
    '<section class="hero"><div class="hero-copy"><span class="eyebrow">' +
    icon("tv") +
    " Featured series</span><h2>" +
    esc(seriesName(pilot[1])) +
    "</h2><p>시트콤의 언어를 읽고, 듣고, 일상에서 쓸 수 있는 표현으로 익혀 보세요.</p>" +
    link(
      url("episode", pilot[0]),
      "에피소드 학습하기 " + icon("arrow"),
      "btn primary",
    ) +
    '</div><figure><img src="./diner.webp" alt="펜과 잉크로 그린 미국 다이너의 거리 풍경"></figure></section>' +
    '<div class="pair"><section class="box"><div class="boxhead"><h2>Continue studying</h2>' +
    icon("book") +
    "</div>" +
    episodeRow(id, d) +
    '<div class="progress"><i style="width:' +
    (done / episodes.length) * 100 +
    '%"></i></div><small>' +
    done +
    " / " +
    episodes.length +
    " 에피소드 학습 완료</small></section>" +
    '<section class="box"><div class="boxhead"><span class="eyebrow accent">Vocabulary spotlight</span>' +
    button(
      "audio",
      focus.lemma,
      '<span aria-label="표제어 합성 발음">' + icon("volume") + "</span>",
      "icon",
    ) +
    "</div>" +
    link(
      url("item", focus.key),
      '<span class="word">' + esc(focus.lemma) + "</span>",
    ) +
    " <small>" +
    esc(focus.ipa) +
    "</small><p>" +
    esc(focus.meaning_ko) +
    '</p></section></div><div class="sectionhead"><h2>Study collections</h2><small>학습 분야별 탐색</small></div>' +
    tiles(menus.filter((m) => m[3]))
  );
}
function filters(sid, season) {
  const c = library.series.find((s) => s.id === sid);
  return (
    '<div class="bar"><label>작품 <select id="series-filter"><option value="">전체 작품</option>' +
    library.series
      .map(
        (s) =>
          '<option value="' +
          attr(s.id) +
          '" ' +
          (s.id === sid ? "selected" : "") +
          ">" +
          esc(s.title) +
          "</option>",
      )
      .join("") +
    '</select></label><label>시즌 <select id="season-filter"><option value="">전체 시즌</option>' +
    Array.from(
      {
        length:
          c?.seasons.length ||
          Math.max(...library.series.map((s) => s.seasons.length)),
      },
      (_, i) =>
        '<option value="' +
        (i + 1) +
        '" ' +
        (String(i + 1) === season ? "selected" : "") +
        ">Season " +
        (i + 1) +
        "</option>",
    ).join("") +
    "</select></label></div>"
  );
}
function episodeList(sid, season) {
  const entries = episodes.filter(
    ([, d]) =>
      (!sid || d.series === sid) && (!season || d.season === Number(season)),
  );
  return (
    subtitle("Episodes", "작품과 시즌으로 게시된 학습 페이지를 찾아보세요.") +
    filters(sid, season) +
    (entries
      .map(
        ([id, d]) =>
          '<article class="box spaced">' + episodeRow(id, d) + "</article>",
      )
      .join("") || empty("이 시즌에 게시된 에피소드가 없습니다."))
  );
}
function seriesPage() {
  return (
    subtitle("TV Series", "작품을 선택해 시즌별 에피소드를 살펴보세요.") +
    library.series
      .map(
        (s) =>
          '<section class="box spaced"><div class="eyebrow">' +
          esc(s.descriptor) +
          "</div><h2>" +
          esc(s.title) +
          '</h2><div class="tools">' +
          s.seasons
            .map((n, i) =>
              link(
                url("episodes", s.id, String(i + 1)),
                "Season " + (i + 1),
                "chip",
              ),
            )
            .join("") +
          "</div></section>",
      )
      .join("")
  );
}
function sourceList(d, ids) {
  return ids
    .filter((id) => id !== d.caption_index?.source)
    .map((id) => d.sources.find((s) => s.id === id))
    .filter(Boolean)
    .map(
      (s) =>
        '<p class="source">' +
        link(s.url, esc(s.title)) +
        ' <span class="tag">' +
        (s.status === "checked" ? "확인" : "접근 제한") +
        "</span><br><small>" +
        esc(s.locator) +
        "</small></p>",
    )
    .join("");
}
function readingRow(label, content) {
  return (
    '<details class="reading-row"><summary>' +
    esc(label) +
    "</summary><div>" +
    content +
    "</div></details>"
  );
}
function markLabel(op, key) {
  const marked = state[op].includes(key);
  return op === "saved"
    ? icon("star") + (marked ? "즐겨찾기 해제" : "즐겨찾기")
    : icon("bookmark") + (marked ? "복습 해제" : "복습 대상");
}
function marks(key) {
  return (
    (state.saved.includes(key) ? icon("star") : "") +
    (state.review.includes(key) ? icon("bookmark") : "")
  );
}
function controls(i) {
  return (
    '<div class="tools">' +
    (i.audio_text ? tts(i.audio_text) : "") +
    button("saved", i.key, markLabel("saved", i.key)) +
    button("review", i.key, markLabel("review", i.key)) +
    "</div>"
  );
}
function studyFigure(f) {
  if (!f) return "";
  const pins = f.panels
    .map((p, n) =>
      p.pin
        ? '<span class="figure-pin" aria-hidden="true" style="left:' +
          Number(p.pin.x) +
          "%;top:" +
          Number(p.pin.y) +
          '%">' +
          (n + 1) +
          "</span>"
        : "",
    )
    .join("");
  const image = f.image
    ? '<div class="figure-art"><img loading="lazy" src="./' +
      attr(f.image) +
      '" alt="' +
      attr(f.panels.map((p) => p.label + " · " + p.value).join(", ")) +
      '">' +
      pins +
      "</div>"
    : "";
  const panels = f.panels
    .map(
      (p, n) =>
        "<li><small>" +
        (p.pin ? n + 1 + " · " : "") +
        esc(p.label) +
        "</small><strong>" +
        esc(p.value) +
        "</strong><span>" +
        esc(p.detail) +
        "</span></li>",
    )
    .join("");
  const table = f.layout === "comparison" || f.layout === "ledger";
  const diagram = table
    ? '<table class="figure-table"><thead><tr><th>항목</th><th>핵심</th><th>해석</th></tr></thead><tbody>' +
      f.panels
        .map(
          (p) =>
            "<tr><th scope='row'>" +
            esc(p.label) +
            "</th><td>" +
            esc(p.value) +
            "</td><td>" +
            esc(p.detail) +
            "</td></tr>",
        )
        .join("") +
      "</tbody></table>"
    : "<ol>" + panels + "</ol>";
  return (
    '<figure class="field-figure ' +
    attr(f.layout) +
    '"><figcaption><h4>' +
    esc(f.title) +
    "</h4><p>" +
    esc(f.caption) +
    "</p></figcaption>" +
    image +
    diagram +
    "<details><summary>" +
    esc(f.question) +
    "</summary><p>" +
    esc(f.answer) +
    "</p></details></figure>"
  );
}
function viewingGuide(id, d) {
  const illustrated = d.items.filter((i) => i.figure);
  if (!illustrated.length) return "";
  const first = illustrated.find((i) => i.figure.image) || illustrated[0];
  return (
    '<section class="study-item guide"><h2>시청 전 읽을 그림</h2>' +
    studyFigure(first.figure) +
    '<div class="tools">' +
    link(url("episode", id, "culture"), "배경 해설 읽기 →", "btn") +
    link(url("episode", id, "scene"), "시청하며 장면 비교하기 →", "btn") +
    link(url("episode", id, "quiz"), "시청 후 이해 점검 →", "btn") +
    "</div></section>"
  );
}
const normalWord = (word) => word.toLowerCase().replaceAll("’", "'").trim();
function attachCaptionWords(data) {
  const catalog = data.caption_words;
  if (!catalog) return;
  for (const [eid, d] of Object.entries(data.episodes)) {
    const inventory = d.caption_index;
    if (!inventory) continue;
    const groups = new Map(),
      related = new Map();
    for (const i of d.items) {
      if (i.attestation !== "episode") continue;
      for (const text of [i.lemma, i.evidence]) {
        for (const word of normalWord(text).match(/[a-z]+(?:['-][a-z]+)*/g) ||
          []) {
          const base = catalog.forms[word]?.base || word;
          if (!related.has(base)) related.set(base, new Set());
          related.get(base).add(i);
        }
      }
    }
    for (const [form, count] of Object.entries(inventory.counts)) {
      const { base, ipa } = catalog.forms[form];
      if (!groups.has(base)) groups.set(base, []);
      groups.get(base).push({ form, ipa, count });
    }
    const indexed = [];
    for (const [base, spellings] of groups) {
      const word = catalog.entries[base],
        key = "caption-word|" + base;
      const evidence = spellings.map((x) => x.form).join(" · ");
      const links = [...(related.get(base) || [])].sort((a, b) => {
        const exact = (i) =>
          normalWord(i.lemma) === base || normalWord(i.evidence) === base;
        return Number(exact(b)) - Number(exact(a)) || a.priority - b.priority;
      });
      const entry = {
        kind: "caption-word",
        key,
        lemma: word.label,
        ipa: word.ipa,
        zipf: word.zipf,
        counted: Object.fromEntries(spellings.map((s) => [s.form, s.count])),
        meaning_ko: inventory.glosses?.[base] || word.ko,
        evidence,
        attestation: "episode",
        priority: 75 + Math.min(links[0]?.priority ?? 10, 20),
        spellings,
        related: links.map((i) => i.key),
        dictionary: word.dictionary,
        audio_text: word.label,
        sources: [inventory.source],
      };
      const headwordNotes = links.filter(
        (i) =>
          normalWord(i.lemma) === base &&
          (i.kind === "vocabulary" || lexicalKinds.has(i.kind)),
      );
      const note = headwordNotes.length === 1 ? headwordNotes[0] : null;
      entry.difficulty = note?.difficulty || word.difficulty;
      entry.importance = note?.importance || word.importance;
      for (const i of headwordNotes) i.captionForms = evidence;
      indexed.push(entry);
      (data.index[key] ||= []).push({
        episode: eid,
        evidence,
        attestation: "episode",
        sources: entry.sources,
        coveredByLesson: headwordNotes.length > 0,
      });
    }
    indexed.sort(
      (a, b) => a.priority - b.priority || a.lemma.localeCompare(b.lemma, "en"),
    );
    d.items.push(...indexed);
  }
}
function captionStudy(i, d, full, inline) {
  const related = i.related.map((k) => d.items.find((item) => item.key === k));
  return (
    '<article class="study-item">' +
    (inline
      ? ""
      : "<h3>" + esc(i.lemma) + "</h3><p>" + esc(i.meaning_ko) + "</p>") +
    "<dl><dt>이 화의 자막 표기 · 일반 발음</dt>" +
    i.spellings
      .map(
        (s) =>
          "<dd>" +
          esc(s.form) +
          " " +
          esc(s.ipa) +
          " · " +
          s.count +
          "회 " +
          (normalWord(s.form) === normalWord(i.lemma) ? "" : tts(s.form)) +
          "</dd>",
      )
      .join("") +
    "</dl>" +
    controls(i) +
    (related.length
      ? "<h4>이 단어가 쓰인 표현과 장면</h4>" +
        related
          .map(
            (r) =>
              '<details class="reading-row"><summary>' +
              esc(r.lemma) +
              " · " +
              esc(r.meaning_ko) +
              "</summary>" +
              study(r, d, false, true) +
              "</details>",
          )
          .join("")
      : "") +
    (i.dictionary
      ? link(
          "https://en.wiktionary.org/wiki/" +
            encodeURIComponent(i.dictionary) +
            "#English",
          "영영사전에서 " + esc(i.dictionary) + " 찾기 ↗",
        )
      : "") +
    '<p class="source">' +
    link(
      "./ipa-dict-license.txt",
      "IPA 자료 · CMUdict / ipa-dict 및 편집 전사",
    ) +
    "</p>" +
    sourceList(d, i.sources) +
    (full ? "" : link(url("item", i.key), "통합 항목 및 등장 기록 →")) +
    "</article>"
  );
}
function study(i, d, full = false, inline = false) {
  if (i.kind === "caption-word") return captionStudy(i, d, full, inline);
  return (
    '<article class="study-item" tabindex="-1"' +
    (full || inline ? "" : ' id="study-' + attr(i.key) + '"') +
    '> <div class="eyebrow">' +
    esc(i.kind) +
    " · " +
    esc(scopes[i.attestation]) +
    "</div>" +
    (inline
      ? ""
      : "<h3>" +
        esc(i.lemma) +
        "</h3>" +
        (i.ipa ? '<p class="ipa">' + esc(i.ipa) + "</p>" : "")) +
    '<div class="tools"><span class="tag">' +
    esc(i.pos) +
    '</span><span class="tag">' +
    esc(i.register) +
    "</span></div>" +
    (inline ? "" : "<p><strong>" + esc(i.meaning_ko) + "</strong></p>") +
    (i.counted
      ? '<p class="count-basis">자막 표기별 빈도 · ' +
        Object.entries(i.counted)
          .map(([form, n]) => esc(form) + " " + n + "회")
          .join(" · ") +
        "</p>"
      : "") +
    "<p>" +
    esc(i.meaning_en) +
    "</p><p>" +
    esc(i.context) +
    "</p>" +
    (i.evidence
      ? "<small>" +
        (i.caption
          ? "영어 자막 " + esc(i.caption.start.slice(3)) + " · "
          : "") +
        esc(i.evidence) +
        "</small>"
      : "") +
    studyFigure(i.figure) +
    "<dl>" +
    i.notes
      .map((n) => "<dt>" + esc(n.title) + "</dt><dd>" + esc(n.body) + "</dd>")
      .join("") +
    "</dl>" +
    i.examples
      .map(
        (e) =>
          "<blockquote><small>" +
          esc(
            {
              original: "자체 작성 예문",
              episode: "에피소드 인용",
              dictionary: "사전 인용",
            }[e.kind],
          ) +
          (e.source
            ? " · " +
              link(d.sources.find((s) => s.id === e.source).url, esc(e.locator))
            : "") +
          "</small><p>" +
          esc(e.en) +
          "</p>" +
          esc(e.ko) +
          "</blockquote>",
      )
      .join("") +
    (i.kind === "pronunciation"
      ? '<p class="quiet">' +
        (i.audio_basis === "general-us"
          ? "일반 미국식 발음 예측 · 배우 음성 미확인"
          : "배우 발음 근거는 출처 참조") +
        "</p>"
      : "") +
    controls(i) +
    (library.index["caption-word|" + normalWord(i.lemma)]
      ? link(
          url("item", "caption-word|" + normalWord(i.lemma)),
          "전체 자막에서 이 표제어 찾기",
        ) + "<br>"
      : "") +
    (i.kind === "vocabulary" && i.sense.startsWith("wn30-")
      ? link(
          "https://wordnetweb.princeton.edu/perl/webwn?s=" +
            encodeURIComponent(i.lemma),
          "WordNet 표제어 열기 ↗",
        )
      : i.sources.includes("wikt-snapshot")
        ? link(
            "https://en.wiktionary.org/wiki/" +
              encodeURIComponent(i.lemma) +
              "#English",
            "Wiktionary 표제어 열기 ↗",
          )
        : "") +
    sourceList(d, i.sources) +
    (!full ? link(url("item", i.key), "통합 항목 및 등장 기록 →") : "") +
    "</article>"
  );
}
function itemPage(k) {
  const refs = library.index[k];
  if (!refs) return empty("항목을 찾을 수 없습니다.");
  return (
    subtitle("Study entry", "의미별 학습 항목과 에피소드 연결 기록") +
    refs
      .map((o) => {
        const d = library.episodes[o.episode];
        return (
          '<div class="sectionhead"><h2>' +
          link(
            url(
              "episode",
              o.episode,
              catOf(d.items.find((i) => i.key === k))?.[0] || "scene",
            ),
            esc(d.title) + " · " + short(d),
          ) +
          "</h2></div>" +
          study(
            d.items.find((i) => i.key === k),
            d,
            true,
          )
        );
      })
      .join("")
  );
}
const levels = {
  basic: "기초",
  elementary: "초급",
  intermediate: "중급",
  upper: "중상급",
  advanced: "고급",
};
const importance = {
  essential: "회화 필수",
  practical: "실전 회화",
  polished: "세련된 표현",
  scene: "장면 핵심",
  listening: "듣기 핵심",
  caution: "사용 주의",
  useful: "확장 추천",
  reference: "참고용",
};
const usageHints = {
  essential: "일상에서 바로 말할 수 있어야 하는 기본 표현",
  practical: "부탁·제안·거절 등 상황에 맞춰 통째로 써 보기 좋은 표현",
  polished: "생각이나 판단의 미묘한 차이를 더 정교하게 전달하는 표현",
  scene: "인물의 의도나 줄거리, 농담을 이해하는 열쇠",
  listening: "축약·연결·낯선 발음 때문에 듣고 놓치기 쉬운 말",
  caution: "모욕·성적 암시 등으로 상대나 상황을 가려야 하는 말",
  useful: "다른 주제나 장면에서도 이해의 폭을 넓혀 주는 어휘",
  reference: "필요할 때 알아보는 정도로 충분한 이름·용어",
};
const rankReasons = {
  1: "장면이나 농담을 이해하는 데 꼭 필요한 말",
  2: "직역하면 화자의 의도나 상황을 오해하기 쉬운 말",
  3: "대화의 세부 의미와 문화적 맥락을 살려 주는 말",
  4: "인물의 일과 목표를 이해하는 데 필요한 핵심 소재",
  5: "실제 장면에서 뜻과 쓰임을 익힐 생활 어휘",
  6: "장면에서 배워 다른 상황에도 응용할 표현과 문장 패턴",
  7: "대사에서 소리와 철자를 연결해 익힐 표현",
  8: "대사 속 유사어와 비교해 익힐 표현",
  9: "제목이나 이번 화의 주제를 한마디로 담은 표현",
  10: "인물의 처지와 사건을 영어로 다시 설명할 때 쓸 표현",
  11: "작품 소개와 줄거리를 읽는 데 도움이 되는 어휘",
  12: "일터와 사업 상황에 응용할 실무 어휘",
  13: "이번 화의 주제를 더 깊이 공부할 때 유용한 세부 용어",
};
const lexicalTabs = ["vocabulary", "expressions", "word-index"];

function prepareWords(data) {
  const byLemma = new Map();
  const totals = new Map();
  for (const d of Object.values(data.episodes)) {
    for (const i of d.items) {
      if ("zipf" in i && (!i.difficulty || !i.importance)) {
        const z = i.zipf;
        i.estimated = true;
        i.difficulty ||=
          z >= 5.5
            ? "basic"
            : z >= 4.8
              ? "elementary"
              : z >= 4
                ? "intermediate"
                : z >= 3
                  ? "upper"
                  : "advanced";
        i.importance ||=
          z >= 5.5
            ? "essential"
            : z >= 4.8
              ? "practical"
              : z >= 3.5
                ? "useful"
                : "reference";
      }
      if (i.counted) {
        const n = Object.values(i.counted).reduce((a, b) => a + b, 0);
        i.count = n;
        totals.set(i.key, (totals.get(i.key) ?? 0) + n);
      }
      if (i.kind === "caption-word" || !("zipf" in i)) continue;
      const lemma = normalWord(i.lemma);
      if (!byLemma.has(lemma)) byLemma.set(lemma, new Set());
      byLemma.get(lemma).add(i.key);
    }
  }
  // Share the known mark only when a caption headword has a single sense.
  for (const d of Object.values(data.episodes)) {
    for (const i of d.items) {
      i.total = totals.get(i.key);
      if (i.kind !== "caption-word") continue;
      const keys = byLemma.get(normalWord(i.lemma));
      if (keys?.size === 1) i.knownKey = keys.values().next().value;
    }
  }
}

function wordMetrics(i, episodeId) {
  if (!("zipf" in i)) return "";
  const { zipf: z, difficulty, importance: value } = i;
  const basis = i.estimated
    ? "빈도에 따른 자동 추정"
    : "문맥과 쓰임에 따른 편집 평가";
  const freq =
    z >= 5 ? "매우 흔함" : z >= 4 ? "흔함" : z >= 3 ? "보통" : z ? "드묾" : "";
  const count = episodeId ? i.count : i.total;
  const times = count == null ? "" : count + "회";
  const caption = episodeId ? "이 화 자막" : "연결된 회차 자막 합계";
  const hint = [
    z ? "일반 영어 Zipf " + z.toFixed(2) : "",
    times ? caption + " " + times : "",
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    '<span class="word-metrics"><span class="word-level" title="' +
    basis +
    '">' +
    levels[difficulty] +
    '</span><span class="word-frequency" title="' +
    attr(hint) +
    '">' +
    ([freq, times].filter(Boolean).join(" · ") || "미집계") +
    '</span><span class="word-value ' +
    attr(value) +
    '" title="' +
    attr(usageHints[value] + " · " + basis) +
    '">' +
    importance[value] +
    "</span></span>"
  );
}

function rankGuide(episodeId) {
  return (
    '<div class="rank-guide"><span>체크하면 맨 아래로 이동합니다. <span class="mark-key">' +
    icon("star") +
    " 즐겨찾기 · " +
    icon("bookmark") +
    " 복습 대상</span></span>" +
    "<details><summary>순위와 표시 기준</summary>" +
    "<p>순위는 이번 화를 공부할 때 먼저 볼 순서입니다. 1~8순위는 장면에서 확인한 말, 9~13순위는 제목·줄거리와 주제에서 확장한 말입니다. 해당 항목이 없는 순위는 건너뜁니다. 같은 순위 안에서는 편집 순서를 따릅니다.</p>" +
    "<p>난이도는 한국어 학습자가 해당 의미를 알아듣는 데 필요한 지식에 따라 <b>기초 → 초급 → 중급 → 중상급 → 고급</b>으로 나눕니다.</p>" +
    '<p>중요도는 이 표현을 어떤 목적으로 익힐지 알려 줍니다.</p><dl class="usage-guide">' +
    Object.entries(importance)
      .map(
        ([key, label]) =>
          "<dt>" + label + "</dt><dd>" + usageHints[key] + "</dd>",
      )
      .join("") +
    "</dl>" +
    "<p>일반 영어 빈도는 표제어의 모든 뜻을 합친 wordfreq 추정치입니다. 100만 단어당 100회 이상은 매우 흔함, 10회 이상은 흔함, 1회 이상은 보통, 그 미만은 드묾입니다. 구문과 미수록어는 일반 빈도를 생략합니다. 편집 평가가 없는 색인 항목은 빈도로 난이도와 중요도를 추정합니다. " +
    link("./frequency-credits.txt", "빈도 자료 출처 ↗") +
    "</p>" +
    "<p>횟수는 " +
    (episodeId ? "이 화" : "이 항목에 연결된 회차 전체") +
    "의 자막에서 센 표기 횟수입니다. 단어는 색인에 묶인 활용형을 합산합니다. 표현은 확인한 어구 기준이며, 다른 뜻으로 쓰인 경우도 포함합니다. 펼치면 집계한 표기를 볼 수 있습니다.</p></details></div>"
  );
}

function rankedRows(groups) {
  return (
    '<div class="rank-head" aria-hidden="true"><span class="mark-head"><span>암기</span><span>즐겨찾기</span><span>복습</span></span><span>번호</span><span>단어·표현</span><span>발음</span><span>뜻</span><span>난이도</span><span>빈도 · 자막</span><span>중요도</span></div>' +
    [...groups]
      .map(([group, lines]) => {
        const label =
          group === "known"
            ? "아는 단어"
            : group === "index"
              ? "자막 색인"
              : group === "review"
                ? ""
                : group +
                  "순위 <span>(" +
                  (rankReasons[group] || "추가 학습 어휘") +
                  ")</span>";
        return (
          '<div class="rank-group" data-group="' +
          group +
          '">' +
          (label ? '<h3 class="rank-heading">' + label + "</h3>" : "") +
          lines.join("") +
          "</div>"
        );
      })
      .join("")
  );
}

function knownLine(i, rank, group, details, known) {
  const key = i.knownKey || i.key;
  return (
    '<div class="ranked-line" data-group="' +
    group +
    '" data-rank="' +
    rank +
    '">' +
    '<div class="row-actions"><label class="known-toggle" title="아는 단어 표시 또는 해제">' +
    '<input type="checkbox" value="' +
    attr(key) +
    '" aria-label="' +
    attr(i.lemma) +
    ' 아는 단어"' +
    (known ? " checked" : "") +
    "></label>" +
    button("saved", i.key, icon("star"), "quick-mark", i.lemma + " 즐겨찾기") +
    button(
      "review",
      i.key,
      icon("bookmark"),
      "quick-mark",
      i.lemma + " 복습 대상",
    ) +
    "</div>" +
    details +
    "</div>"
  );
}

function metricOptions(group, prefix, labels) {
  return (
    '<optgroup label="' +
    group +
    '">' +
    Object.entries(labels)
      .map(
        ([key, label]) =>
          '<option value="' + prefix + key + '">' + label + "</option>",
      )
      .join("") +
    "</optgroup>"
  );
}

function entryList(entries, episodeId = "", tab = "") {
  const ranked = lexicalTabs.includes(tab) || tab === "review";
  if (!entries.length) return empty("게시된 학습 항목이 없습니다.");
  let hasTargets = false;
  const groups = new Map(),
    known = [],
    rows = [];
  const knownOrder = new Map(state.known.map((key, n) => [key, n]));
  entries.forEach((i, index) => {
    const records = library.index[i.key].filter(
      (o) => !episodeId || o.episode === episodeId,
    );
    const recordScopes = records.map((o) => o.attestation);
    if (ranked && i.difficulty)
      recordScopes.push("level-" + i.difficulty, "importance-" + i.importance);
    if (records.some((o) => o.lexical_target)) {
      hasTargets = true;
      recordScopes.push("lexical-target");
    }
    const evidence = episodeId
      ? i.evidence
      : records.map((o) => o.evidence || "").join(" ");
    const searchText = normalWord(
      [i.lemma, i.ipa, i.meaning_ko, evidence, i.captionForms || ""].join(" "),
    );
    const illustration = i.figure?.image
      ? '<img class="entry-thumb" loading="lazy" alt="" src="./' +
        attr(i.figure.image) +
        '">'
      : "";
    const visualLabel = i.figure
      ? {
          sequence: "순서도",
          comparison: "비교표",
          ledger: "계산표",
          scene: "삽화",
        }[i.figure.layout]
      : "";
    const rank = index + 1;
    const details =
      '<details class="vocab-row' +
      (i.ipa ? "" : " no-ipa") +
      '" data-key="' +
      attr(i.key) +
      '" data-scopes="' +
      attr(recordScopes.join(" ")) +
      '" data-search="' +
      attr(searchText) +
      '">' +
      "<summary>" +
      (ranked ? '<span class="word-rank">' + rank + "</span>" : "") +
      '<span class="entry-title">' +
      illustration +
      "<strong>" +
      esc(i.lemma) +
      "</strong>" +
      (ranked ? "" : '<span class="word-flags">' + marks(i.key) + "</span>") +
      (visualLabel ? "<small>" + esc(visualLabel) + "</small>" : "") +
      "</span>" +
      (ranked ? '<span class="word-meaning">' : "") +
      '<span class="word-ipa">' +
      esc(i.ipa) +
      '</span><span class="word-gloss">' +
      esc(i.meaning_ko) +
      "</span>" +
      (ranked ? "</span>" + wordMetrics(i, episodeId) : "") +
      icon("next") +
      '</summary><div class="word-detail"></div></details>';
    if (!ranked) {
      rows.push(details);
      return;
    }
    const group =
      tab === "review"
        ? "review"
        : i.kind === "caption-word"
          ? "index"
          : i.priority;
    if (!groups.has(group)) groups.set(group, []);
    const order = knownOrder.get(i.knownKey || i.key);
    const line = knownLine(i, rank, group, details, order !== undefined);
    if (order === undefined) groups.get(group).push(line);
    else known.push({ order, line });
  });
  if (ranked)
    groups.set(
      "known",
      known.sort((a, b) => a.order - b.order).map((x) => x.line),
    );
  return (
    '<section class="word-list' +
    (ranked ? " ranked" : "") +
    '" data-episode="' +
    attr(episodeId) +
    '"><div class="word-toolbar">' +
    '<input type="search" class="word-query" aria-label="목록에서 표현 또는 뜻 찾기" placeholder="표현 또는 뜻 찾기">' +
    '<select class="word-scope" aria-label="학습 항목 필터"><option value="">전체 항목</option>' +
    (hasTargets
      ? '<option value="lexical-target">난어·놓치기 쉬운 뜻</option>'
      : "") +
    (ranked
      ? metricOptions("난이도", "level-", levels) +
        metricOptions("중요도", "importance-", importance)
      : "") +
    metricOptions("출처 범위", "", scopes) +
    "</select>" +
    (ranked
      ? '<select class="known-filter" aria-label="암기 상태"><option value="">전체 상태</option><option value="new">학습할 단어</option><option value="known">아는 단어</option></select>'
      : "") +
    '<small aria-live="polite" class="word-count">' +
    entries.length +
    "개 항목" +
    (ranked ? " · 아는 단어 " + known.length : "") +
    "</small></div>" +
    (ranked ? rankGuide(episodeId) : "") +
    '<div class="word-rows">' +
    (ranked ? rankedRows(groups) : rows.join("")) +
    '</div><p class="word-empty" hidden>일치하는 항목이 없습니다.</p></section>'
  );
}
function filterEntries(list) {
  const query = list
    .querySelector(".word-query")
    .value.trim()
    .toLocaleLowerCase()
    .replaceAll("’", "'");
  const scope = list.querySelector(".word-scope").value;
  const filter = list.querySelector(".known-filter");
  let count = 0,
    knownCount = 0;
  for (const row of list.querySelectorAll(".vocab-row")) {
    const known = row.closest(".rank-group")?.dataset.group === "known";
    row.hidden =
      (filter?.value && known !== (filter.value === "known")) ||
      !row.dataset.search.includes(query) ||
      (scope !== "" && !row.dataset.scopes.split(" ").includes(scope));
    if (!row.hidden) {
      count++;
      if (known) knownCount++;
    }
  }
  list.querySelector(".word-count").textContent =
    count + "개 항목" + (filter ? " · 아는 단어 " + knownCount : "");
  list.querySelector(".word-empty").hidden = count > 0;
}
function moveKnown(input) {
  const list = input.closest(".word-list");
  const current = input.closest(".ranked-line");
  const checked = input.checked;
  const key = input.value;
  state.known = state.known.filter((k) => k !== key);
  if (checked) state.known.push(key);
  save();
  const visible = [
    ...list.querySelectorAll(".ranked-line:has(.vocab-row:not([hidden]))"),
  ];
  const index = visible.indexOf(current);
  const next = visible[index + 1] || visible[index - 1];
  for (const box of list.querySelectorAll(".known-toggle input")) {
    if (box.value !== key) continue;
    box.checked = checked;
    const line = box.closest(".ranked-line");
    line.querySelector("details").open = false;
    const group = checked ? "known" : line.dataset.group;
    const target = list.querySelector(
      '.rank-group[data-group="' + group + '"]',
    );
    const before = checked
      ? null
      : [...target.querySelectorAll(".ranked-line")].find(
          (other) => Number(other.dataset.rank) > Number(line.dataset.rank),
        );
    target.insertBefore(line, before || null);
  }
  filterEntries(list);
  const focus =
    next?.querySelector("input") || list.querySelector(".known-filter");
  focus.focus({ preventScroll: true });
}
document.addEventListener("input", (e) => {
  if (e.target.matches(".word-query, .word-scope, .known-filter"))
    filterEntries(e.target.closest(".word-list"));
});
document.addEventListener(
  "toggle",
  (e) => {
    const row = e.target;
    if (!row.matches?.(".vocab-row[open]")) return;
    const detail = row.querySelector(".word-detail");
    if (detail.childElementCount) return;
    const episodeId = row.closest(".word-list").dataset.episode;
    const occurrences = episodeId
      ? [{ episode: episodeId }]
      : library.index[row.dataset.key];
    detail.innerHTML = occurrences
      .map((o) => {
        const d = library.episodes[o.episode];
        const i = d.items.find((i) => i.key === row.dataset.key);
        const backlink = episodeId
          ? ""
          : link(
              url("episode", o.episode, catOf(i)?.[0] || "scene"),
              esc(seriesName(d)) + " · " + short(d) + " · " + esc(d.title),
              "word-origin",
            );
        return backlink + study(i, d, !episodeId, true);
      })
      .join("");
  },
  true,
);
function category(m, kind) {
  const all = senses.filter((i) => listedInCategory(i, m));
  const kinds = [...new Set(all.map((i) => i.kind))];
  return (
    subtitle(
      m[1],
      "의미별 항목을 열면 예문, 출처, 연결된 에피소드를 볼 수 있습니다.",
    ) +
    (kinds.length > 1
      ? '<div class="bar">' +
        [
          ["", "전체"],
          ...kinds.map((k) => [k, k === "caption-word" ? "자막 색인" : k]),
        ]
          .map(([k, t]) => link(url(m[0], k), esc(t), "chip"))
          .join("") +
        "</div>"
      : "") +
    entryList(
      all.filter((i) => !kind || i.kind === kind),
      "",
      m[0],
    )
  );
}
function quizFeedback(q, value) {
  if (value === undefined) return "";
  return (
    (value === q.answer
      ? "정답입니다. "
      : "정답은 " + q.choices[q.answer] + ". ") + q.explanation
  );
}
function quiz(d, id) {
  return (
    '<div class="word-rows quiz-list">' +
    d.quiz
      .map((q, j) => {
        const value = formAnswers[id + ":" + j];
        return (
          '<details class="quiz-row"><summary><small>' +
          String(j + 1).padStart(2, "0") +
          "</small><strong>" +
          esc(q.prompt) +
          "</strong>" +
          icon("next") +
          '</summary><div class="word-detail quiz">' +
          (q.audio ? tts(q.audio) : "") +
          q.choices
            .map((c, k) => button("answer", j + "," + k, esc(c)))
            .join("") +
          '<p class="feedback" role="status">' +
          esc(quizFeedback(q, value)) +
          "</p></div></details>"
        );
      })
      .join("") +
    "</div>"
  );
}
function episodePage(id, tab = "overview") {
  const d = library.episodes[id];
  if (!d) return empty("에피소드를 찾을 수 없습니다.");
  const tabs = [
    ["overview", "Episode Overview"],
    ["culture", "Background Knowledge"],
    ["scene", "Scene Context"],
    ...menus.filter((m) => m[3] && m[0] !== "culture").map((m) => [m[0], m[1]]),
    ["quiz", "Review & Quiz"],
    ["sources", "Sources"],
  ];
  const m = menus.find((m) => m[0] === tab),
    items = d.items.filter((i) =>
      tab === "scene"
        ? i.kind === "scene"
        : tab === "word-index"
          ? i.kind === "caption-word"
          : listedInCategory(i, m, id),
    );
  let panel;
  if (tab === "overview")
    panel =
      '<article class="study-item"><h2>Episode Overview</h2><p class="tag">' +
      (d.overview.status === "verified"
        ? "출처 확인"
        : "Unverified · 줄거리 확인 대기") +
      "</p>" +
      (d.overview.ko ? "<p>" + esc(d.overview.ko) + "</p>" : "") +
      [
        ["en", "English summary"],
        ["characters", "주요 인물"],
        ["situation", "장면을 볼 때"],
      ]
        .filter(([k]) => d.overview[k])
        .map(([k, label]) =>
          readingRow(label, "<p>" + esc(d.overview[k]) + "</p>"),
        )
        .join("") +
      readingRow(
        "근거와 확인 범위",
        d.limitations
          .map((t) => '<p class="note">' + esc(t) + "</p>")
          .join("") + sourceList(d, d.overview.sources),
      ) +
      "</article>" +
      viewingGuide(id, d);
  else if (tab === "sources")
    panel =
      '<section class="study-item"><h2>Sources</h2>' +
      d.sources
        .map((s) =>
          readingRow(
            s.title + (s.status === "checked" ? " · 확인" : " · 접근 제한"),
            "<p>" + esc(s.locator) + "</p>" + link(s.url, "출처 열기 ↗"),
          ),
        )
        .join("") +
      "</section>";
  else if (tab === "quiz") panel = quiz(d, id);
  else
    panel =
      "<h2>" +
      esc(
        tab === "word-index"
          ? "자막 전체 어휘"
          : tabs.find((t) => t[0] === tab)?.[1] || "Study notes",
      ) +
      "</h2>" +
      (d.caption_index && ["vocabulary", "word-index"].includes(tab)
        ? '<div class="bar">' +
          link(url("episode", id, "vocabulary"), "우선순위로 보기", "chip") +
          link(
            url("episode", id, "word-index"),
            "자막 전체 어휘 · " +
              Object.keys(d.caption_index.counts).length +
              "가지 표기",
            "chip",
          ) +
          "</div>" +
          (tab === "word-index"
            ? '<p class="sub">같은 단어의 활용형을 한 행에 모았습니다. 검색하면 자막에 나온 철자와 횟수를 확인할 수 있습니다.</p>'
            : "")
        : "") +
      entryList(items, id, tab);
  return (
    '<div class="eyebrow accent">' +
    esc(seriesName(d)) +
    " / " +
    short(d) +
    "</div>" +
    subtitle(d.title, "에피소드 학습 노트") +
    '<div class="tools">' +
    button(
      "done",
      id,
      icon("check") +
        (state.done.includes(id) ? "학습 완료 취소" : "학습 완료 표시"),
    ) +
    '</div><div class="bar">' +
    tabs
      .map(
        ([k, t]) =>
          '<a class="chip" aria-current="' +
          (k === tab || (k === "vocabulary" && tab === "word-index")) +
          '" href="' +
          url("episode", id, k) +
          '">' +
          esc(t) +
          "</a>",
      )
      .join("") +
    "</div>" +
    panel
  );
}
function reviewPage() {
  const top =
    subtitle("Review", "저장한 항목을 검색하고 목록에서 바로 펼쳐 보세요.") +
    '<div class="bar">' +
    [
      ["saved", "즐겨찾기"],
      ["review", "복습 대상"],
      ["cards", "플래시카드"],
    ]
      .map(
        ([k, t]) =>
          '<button class="chip" aria-current="' +
          (k === reviewFilter) +
          '" data-op="filter" data-v="' +
          k +
          '">' +
          t +
          "</button>",
      )
      .join("") +
    "</div>";
  if (reviewFilter !== "cards") {
    const items = senses.filter((i) => state[reviewFilter].includes(i.key));
    return (
      top +
      (items.length
        ? entryList(items, "", "review")
        : empty(
            reviewFilter === "saved"
              ? "즐겨찾기가 비어 있습니다. 학습 항목을 펼쳐 별을 눌러 보세요."
              : "복습 대상이 없습니다. 학습 항목을 펼쳐 북마크를 눌러 보세요.",
          ))
    );
  }
  const items = senses;
  cardNo = ((cardNo % items.length) + items.length) % items.length || 0;
  const i = items[cardNo];
  return (
    top +
    (i
      ? '<section class="box flash"><div class="eyebrow">Flashcards · ' +
        (cardNo + 1) +
        " / " +
        items.length +
        '</div><h2 class="spaced">' +
        esc(flipped ? i.meaning_ko : i.lemma) +
        "</h2>" +
        button("flip", "", flipped ? "표현 보기" : "뜻 보기") +
        '<div class="tools">' +
        button("prev", "", "이전") +
        button("forward", "", "다음") +
        "</div>" +
        link(url("item", i.key), "학습 노트 열기") +
        "</section>"
      : empty("해당하는 카드가 없습니다."))
  );
}
function render() {
  if (!library) return;
  const [r, a = "", b = ""] = route();
  let content,
    active = r,
    title;
  if (r === "home") content = home();
  else if (r === "series") content = seriesPage();
  else if (r === "episodes") content = episodeList(a, b);
  else if (r === "episode") {
    content = episodePage(a, b || "overview");
    active = "episodes";
    title = library.episodes[a]?.title;
  } else if (r === "item") {
    content = itemPage(a);
    const i = senses.find((i) => i.key === a);
    active = catOf(i || {})?.[0] || "episodes";
    title = i?.lemma;
  } else if (r === "review") content = reviewPage();
  else {
    const m = menus.find((m) => m[0] === r && m[3]);
    content = m ? category(m, a) : empty("페이지를 찾을 수 없습니다.");
  }
  nav(active);
  title = title || menus.find((m) => m[0] === active)?.[1] || "Archive";
  $("#crumb").innerHTML = "Archive &nbsp; / &nbsp; <b>" + esc(title) + "</b>";
  document.title = title + " · Margin Notes";
  $("#main").innerHTML = content;
}
function search() {
  const q = $("#query").value.toLocaleLowerCase().trim();
  if (!q) {
    $("#results").innerHTML = empty(
      "찾고 싶은 영어 표현이나 한국어 뜻을 입력하세요.",
    );
    return;
  }
  const results = [];
  for (const [id, d] of episodes) {
    const sections = [
      [
        "overview",
        [
          d.title,
          seriesName(d),
          short(d),
          "S" +
            String(d.season).padStart(2, "0") +
            "E" +
            String(d.episode).padStart(2, "0"),
          overviewText(d),
          ...d.limitations,
        ],
      ],
      ["quiz", d.quiz],
      ["sources", d.sources],
    ];
    for (const [tab, data] of sections)
      if (JSON.stringify(data).toLowerCase().includes(q))
        results.push([
          url("episode", id, tab),
          d.title,
          short(d) + " · " + tab,
        ]);
    for (const i of d.items) {
      const text =
        i.kind === "caption-word"
          ? [i.lemma, i.evidence, i.meaning_ko].join(" ")
          : JSON.stringify(i);
      if (normalWord(text).includes(normalWord(q)))
        results.push([
          url("item", i.key),
          i.lemma,
          i.meaning_ko,
          normalWord(i.lemma) === normalWord(q)
            ? 0
            : normalWord(i.lemma).startsWith(normalWord(q))
              ? 1
              : 2,
        ]);
    }
  }
  results.sort((a, b) => (a[3] ?? 2) - (b[3] ?? 2));
  const hits = new Map();
  for (const result of results)
    if (!hits.has(result[0])) hits.set(result[0], result);
  $("#results").innerHTML =
    [...hits.values()]
      .map(([u, t, s]) =>
        link(u, esc(t) + "<small>" + esc(s) + "</small>", "hit"),
      )
      .join("") || empty("검색 결과가 없습니다.");
}
function audio(text) {
  if (!window.speechSynthesis) {
    notify("이 브라우저에서는 합성 음성을 지원하지 않습니다.");
    return;
  }
  const synth = window.speechSynthesis;
  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = "en-US";
  const voice = synth
    .getVoices()
    .find((v) => v.lang.replace("_", "-").toLowerCase() === "en-us");
  if (voice) utt.voice = voice;
  utt.rate = 0.88;
  utt.onerror = (e) => {
    if (!["interrupted", "canceled"].includes(e.error))
      notify("합성 음성을 재생할 수 없습니다. 기기의 영어 음성을 확인하세요.");
  };
  synth.cancel();
  synth.speak(utt);
}
function openSearch() {
  $("#search").showModal();
  $("#query").focus();
  search();
}
$("#logo").innerHTML = icon("book");
$("#menu").innerHTML = icon("menu");
$("#search-open").innerHTML =
  icon("search") + "<span>Search archive</span><kbd>/</kbd>";
applyTheme();
$("#theme").onclick = () => {
  state.theme = state.theme === "dark" ? "light" : "dark";
  applyTheme();
  save();
};
$("#menu").onclick = () =>
  $("#menu").setAttribute(
    "aria-expanded",
    $("#shell").classList.toggle("open"),
  );
$("#search-open").onclick = openSearch;
$("#query").oninput = search;
document.addEventListener("keydown", (e) => {
  if (
    e.key === "/" &&
    !e.ctrlKey &&
    !e.metaKey &&
    !["INPUT", "TEXTAREA", "SELECT"].includes(document.activeElement.tagName) &&
    !$("#search").open
  ) {
    e.preventDefault();
    openSearch();
  }
});
document.addEventListener("change", (e) => {
  if (e.target.matches(".known-toggle input")) moveKnown(e.target);
  if (e.target.id === "series-filter" || e.target.id === "season-filter")
    location.hash = url(
      "episodes",
      $("#series-filter").value,
      e.target.id === "series-filter" ? "" : $("#season-filter").value,
    );
});
document.addEventListener("click", (e) => {
  if (e.target.closest(".hit")) $("#search").close();
  const el = e.target.closest("[data-op]");
  if (!el) return;
  const op = el.dataset.op,
    v = el.dataset.v;
  if (op === "audio") {
    audio(v);
    return;
  }
  if (["saved", "review", "done"].includes(op)) {
    state[op] = state[op].includes(v)
      ? state[op].filter((x) => x !== v)
      : [...state[op], v];
    save();
    if (op === "saved" || op === "review") {
      const match = CSS.escape(v);
      for (const control of document.querySelectorAll(
        'button[data-op="' + op + '"][data-v="' + match + '"]',
      )) {
        if (!control.classList.contains("quick-mark"))
          control.innerHTML = markLabel(op, v);
        control.setAttribute("aria-pressed", state[op].includes(v));
      }
      const list = el.closest(".word-list");
      if (!list) return;
      for (const row of list.querySelectorAll(
        '.vocab-row[data-key="' + match + '"]',
      )) {
        const flags = row.querySelector(".word-flags");
        if (flags) flags.innerHTML = marks(v);
        if (
          route()[0] === "review" &&
          reviewFilter === op &&
          !state[op].includes(v)
        ) {
          row.closest(".ranked-line").remove();
          if (list.querySelector(".vocab-row")) filterEntries(list);
          else render();
        }
      }
      return;
    }
  }
  if (op === "filter") {
    reviewFilter = v;
    flipped = false;
    cardNo = 0;
  }
  if (op === "flip") flipped = !flipped;
  if (op === "prev" || op === "forward") {
    cardNo += op === "prev" ? -1 : 1;
    flipped = false;
  }
  if (op === "answer") {
    const [j, k] = v.split(",");
    const episodeId = route()[1];
    formAnswers[episodeId + ":" + j] = Number(k);
    el.closest(".quiz").querySelector(".feedback").textContent = quizFeedback(
      library.episodes[episodeId].quiz[Number(j)],
      Number(k),
    );
    return;
  }
  render();
});
window.addEventListener("hashchange", () => {
  $("#shell").classList.remove("open");
  $("#menu").setAttribute("aria-expanded", "false");
  render();
  window.scrollTo(0, 0);
});
fetch("./library.json")
  .then((r) => {
    if (!r.ok) throw Error();
    return r.json();
  })
  .then((d) => {
    attachCaptionWords(d);
    prepareWords(d);
    library = d;
    episodes = Object.entries(d.episodes);
    senses = Object.keys(d.index)
      .map((k) =>
        d.episodes[d.index[k][0].episode].items.find((i) => i.key === k),
      )
      .sort((a, b) => a.priority - b.priority);
    render();
  })
  .catch(() => {
    $("#main").textContent =
      "학습 데이터를 열 수 없습니다. 사이트를 다시 빌드한 뒤 HTTP 서버에서 열어 주세요.";
  });
