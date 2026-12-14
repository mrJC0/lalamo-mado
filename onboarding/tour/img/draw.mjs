// Draws the tour's pictures: the action icons and one role picture per page. Run `node onboarding/tour/img/draw.mjs` after changing it.

import { writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const YOU = "#4f46e5";
const AGENT = "#d97757";
const SEE = "#0d9488";
const RUN = "#0e7490";
const WHITE = "#fff";

const esc = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const save = (name, svg) => writeFileSync(join(here, name), svg);

const STYLE = `<style>
.card{fill:#f8fafc;stroke:#e2e8f0}.ink{fill:#0f172a}.muted{fill:#64748b}.win{fill:#fff;stroke:#cbd5e1}.bar{fill:#cbd5e1}.chrome{fill:#e2e8f0}.line{stroke:#94a3b8}
text{font-family:"Segoe UI",system-ui,sans-serif}
@media (prefers-color-scheme:dark){.card{fill:#1e293b;stroke:#334155}.ink{fill:#e2e8f0}.muted{fill:#94a3b8}.win{fill:#0f172a;stroke:#475569}.bar{fill:#475569}.chrome{fill:#334155}.line{stroke:#64748b}}
</style>`;

const ICONS = {
  select: ["select", "Select: drag across the text", YOU,
    `<rect x="3" y="7" width="8" height="4" rx="1" fill="${WHITE}" opacity=".55"/><path d="M12.5 4v10M11 4h3M11 14h3" stroke="${WHITE}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`],
  click: ["click", "Click: a button, a chip, or a block with Alt held", YOU,
    `<path d="M6 3.5v10.2l2.5-2.3 1.7 3.4 1.6-.8-1.7-3.3h3.4z" fill="${WHITE}"/>`],
  key: ["keys", "Press keys", YOU,
    `<rect x="3" y="4.5" width="12" height="9" rx="2" fill="none" stroke="${WHITE}" stroke-width="1.5"/><path d="M6 10.5h6M6 7.5h.01M9 7.5h.01M12 7.5h.01" stroke="${WHITE}" stroke-width="1.5" stroke-linecap="round"/>`],
  type: ["type", "Type", YOU,
    `<path d="M4 14l.7-2.8 6.9-6.9 2.1 2.1-6.9 6.9z" fill="${WHITE}"/><path d="M10.6 5.3l2.1 2.1" stroke="${YOU}" stroke-width="1"/>`],
  speak: ["speak", "Speak", YOU,
    `<circle cx="6" cy="9" r="2" fill="${WHITE}"/><path d="M9.5 6.2a4 4 0 0 1 0 5.6M12 4a7 7 0 0 1 0 10" stroke="${WHITE}" stroke-width="1.5" stroke-linecap="round" fill="none"/>`],
  chat: ["in chat", "Say it in your Claude Code chat", YOU,
    `<path d="M3.5 4.5h11a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1H8l-3 2.5v-2.5H3.5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1z" fill="none" stroke="${WHITE}" stroke-width="1.4" stroke-linejoin="round"/><path d="M6 7l1.8 1.5L6 10M9.5 10h2.5" stroke="${WHITE}" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`],
  agent: ["agent", "The agent does this", AGENT,
    `<path d="M9 3v2.5" stroke="${WHITE}" stroke-width="1.4" stroke-linecap="round"/><circle cx="9" cy="2.8" r="1.1" fill="${WHITE}"/><rect x="3.5" y="5.5" width="11" height="8.5" rx="2.5" fill="${WHITE}"/><circle cx="7" cy="9.5" r="1.2" fill="${AGENT}"/><circle cx="11" cy="9.5" r="1.2" fill="${AGENT}"/>`],
  see: ["you see", "What you should see", SEE,
    `<path d="M2.5 9C4.5 5.5 13.5 5.5 15.5 9 13.5 12.5 4.5 12.5 2.5 9z" fill="none" stroke="${WHITE}" stroke-width="1.4" stroke-linejoin="round"/><circle cx="9" cy="9" r="2" fill="${WHITE}"/>`],
};

// One width for every icon, so the step text after it lines up in a column.
const ICON_WIDTH = 74;
for (const [name, [word, title, colour, glyph]] of Object.entries(ICONS))
  save(`${name}.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="${ICON_WIDTH}" height="18" viewBox="0 0 ${ICON_WIDTH} 18" role="img"><title>${esc(title)}</title>${STYLE}<rect width="18" height="18" rx="4" fill="${colour}"/>${glyph}<text x="24" y="13.5" font-size="12.5" class="muted">${esc(word)}</text></svg>\n`);

save("ask.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" width="138" height="22" viewBox="0 0 138 22" role="img"><title>Ask your agent, in the chat or in a comment: it explains how things work here, says whether what you want exists, and adjusts the system to you</title>` +
  `<rect width="138" height="22" rx="11" fill="${AGENT}"/><g transform="translate(5 2)">${ICONS.agent[3]}</g>` +
  `<text x="28" y="15.5" font-size="12.5" font-weight="700" fill="${WHITE}" font-family="Segoe UI,system-ui,sans-serif">ask your agent</text></svg>\n`);

const MIC = "#e11d48";
save("mic.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" width="112" height="22" viewBox="0 0 112 22" role="img"><title>Use the mic: Ctrl+D in any comment or reply box, and say it; speaking is three to five times faster than typing</title>` +
  `<rect width="112" height="22" rx="11" fill="${MIC}"/><g transform="translate(5 2)"><rect x="7" y="2.5" width="4" height="8" rx="2" fill="${WHITE}"/>` +
  `<path d="M5 8.5a4 4 0 0 0 8 0M9 12.5v3M6.5 15.5h5" stroke="${WHITE}" stroke-width="1.5" stroke-linecap="round" fill="none"/></g>` +
  `<text x="28" y="15.5" font-size="12.5" font-weight="700" fill="${WHITE}" font-family="Segoe UI,system-ui,sans-serif">use the mic</text></svg>\n`);

const TRY_WIDTH = 196;
save("try.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" width="${TRY_WIDTH}" height="40" viewBox="0 0 ${TRY_WIDTH} 40" role="img"><title>Try it hands-on: hold Alt, click this box, then Send now, and the agent opens this page of the tour in a new tab</title>` +
  `<rect width="${TRY_WIDTH}" height="40" rx="20" fill="${YOU}"/><circle cx="20" cy="20" r="13" fill="${WHITE}"/><path d="M16.5 13.5L26.5 20 16.5 26.5z" fill="${YOU}"/>` +
  `<text x="42" y="26.5" font-size="18" font-weight="700" fill="${WHITE}" font-family="Segoe UI,system-ui,sans-serif">try it hands-on</text></svg>\n`);

const W = 760;
const YOU_X = 76;
const AGENT_X = 684;
const TOP = 80;
const BOTTOM = 126;

const arrow = (from, to, y, colour) => {
  const base = to - Math.sign(to - from) * 9;
  return `<path d="M${from} ${y}H${base}" stroke="${colour}" stroke-width="2.5" stroke-linecap="round"/><path d="M${to} ${y}L${base} ${y - 5.5}L${base} ${y + 5.5}z" fill="${colour}"/>`;
};

const text = (lines, x, y, { size = 12.5, cls = "ink", anchor = "middle", weight = 400, upward = false } = {}) => {
  const all = [].concat(lines);
  const first = upward ? y - 15 * (all.length - 1) : y;
  return `<text x="${x}" y="${first}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}" class="${cls}">${all.map((line, i) => `<tspan x="${x}" dy="${i ? 15 : 0}">${esc(line)}</tspan>`).join("")}</text>`;
};

const names = (x, name, role) => text(name, x, 152, { size: 14, weight: 600 }) + text(role, x, 169, { size: 11.5, cls: "muted" });

const person = (x) =>
  `<circle cx="${x}" cy="66" r="17" fill="${YOU}"/><path d="M${x - 30} 126Q${x - 30} 92 ${x} 92Q${x + 30} 92 ${x + 30} 126z" fill="${YOU}"/>` + names(x, "You", "the reviewer");

const robot = (x, colour, name, role) =>
  `<path d="M${x} 42v14" stroke="${colour}" stroke-width="3" stroke-linecap="round"/><circle cx="${x}" cy="40" r="4.5" fill="${colour}"/>` +
  `<rect x="${x - 28}" y="56" width="56" height="44" rx="11" fill="${colour}"/><circle cx="${x - 13}" cy="76" r="5.5" fill="${WHITE}"/><circle cx="${x + 13}" cy="76" r="5.5" fill="${WHITE}"/>` +
  `<path d="M${x - 8} 90h16" stroke="${WHITE}" stroke-width="2.5" stroke-linecap="round"/><rect x="${x - 18}" y="104" width="36" height="22" rx="6" fill="${colour}"/>` +
  names(x, name, role);

const LINES = [[68, 148], [84, 120], [100, 140], [116, 96], [132, 132], [148, 110]];
const bars = (rows, x = 306) => rows.map(([y, width]) => `<rect x="${x}" y="${y}" width="${width}" height="7" rx="3.5" class="bar"/>`).join("");

const browser = (inner, caption = "review page") =>
  `<rect x="290" y="36" width="180" height="128" rx="8" class="win" stroke-width="1.5"/>` +
  `<path d="M290.75 44a7.25 7.25 0 0 1 7.25-7.25h164a7.25 7.25 0 0 1 7.25 7.25v12H290.75z" class="chrome"/>` +
  `<circle cx="302" cy="46" r="3" fill="#ef4444" opacity=".7"/><circle cx="312" cy="46" r="3" fill="#f59e0b" opacity=".7"/><circle cx="322" cy="46" r="3" fill="#22c55e" opacity=".7"/>` +
  text(caption, 460, 50, { size: 10, cls: "muted", anchor: "end" }) + inner;

function picture(file, { title, youDo, agentGets, agentDoes, youSee, page, right, height = 190, extra = "" }) {
  const answerer = right ?? robot(AGENT_X, AGENT, "Agent", "your Claude Code chat");
  const answerColour = right ? RUN : AGENT;
  const body =
    `<rect x="1" y="1" width="${W - 2}" height="${height - 2}" rx="14" class="card" stroke-width="1.5"/>` +
    person(YOU_X) + answerer + page +
    arrow(124, 282, TOP, YOU) + text(youDo, 203, TOP - 12, { upward: true }) +
    arrow(478, 636, TOP, YOU) + text(agentGets, 557, TOP - 12, { upward: true }) +
    arrow(636, 478, BOTTOM, answerColour) + text(agentDoes, 557, BOTTOM + 20) +
    arrow(282, 124, BOTTOM, answerColour) + text(youSee, 203, BOTTOM + 20) +
    extra;
  save(file, `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${height}" viewBox="0 0 ${W} ${height}" role="img"><title>${esc(title)}</title>${STYLE}${body}</svg>\n`);
}

const highlight = (x, y, width, colour) => `<rect x="${x}" y="${y - 3}" width="${width}" height="13" rx="3" fill="${colour}" opacity=".35"/>`;
const emoji = (glyph, x, y, size = 11) => `<text x="${x}" y="${y}" font-size="${size}" text-anchor="middle">${glyph}</text>`;
const replyCard = (y) =>
  `<rect x="314" y="${y}" width="144" height="40" rx="6" fill="${AGENT}" fill-opacity=".12" stroke="${AGENT}" stroke-width="1.2"/>` +
  `<rect x="322" y="${y + 9}" width="10" height="9" rx="2.5" fill="${AGENT}"/><rect x="340" y="${y + 10}" width="104" height="7" rx="3.5" class="bar"/><rect x="340" y="${y + 24}" width="80" height="7" rx="3.5" class="bar"/>`;

const commentPage = browser(highlight(303, 84, 126, "#8b5cf6") + bars(LINES.slice(0, 3)) + emoji("❓", 442, 92) + replyCard(114));

picture("roles.svg", {
  title: "You point at the text in the review page; the agent gets only your notes and their lines, answers in the page, and edits the file on disk",
  youDo: "read · point · say",
  agentGets: ["only your notes", "and their lines"],
  agentDoes: "answers · marks",
  youSee: ["answers next to", "your notes"],
  page: commentPage,
  height: 262,
  extra:
    `<path d="M380 166v24" class="line" stroke-width="2" stroke-dasharray="4 4"/>` + text("renders it", 390, 183, { size: 11, cls: "muted", anchor: "start" }) +
    `<path d="M366 194h22l10 10v42h-32z" class="win" stroke-width="1.5"/><path d="M388 194v10h10" class="line" stroke-width="1.5" fill="none"/>` +
    text(".md", 382, 230, { size: 11, weight: 600, cls: "muted" }) +
    text("the file, on disk", 412, 236, { size: 11.5, cls: "muted", anchor: "start" }) +
    `<path d="M684 182Q684 222 412 220" stroke="${AGENT}" stroke-width="2.5" fill="none" stroke-linecap="round"/><path d="M404 220l10-5.5v11z" fill="${AGENT}"/>` +
    text("edits it", 560, 246, { size: 12.5 }),
});

picture("p1-comment.svg", {
  title: "You select a sentence, pick ❓ Question and Send now; the agent gets the quote and its lines, and answers under your card",
  youDo: "select · ❓ · Send now",
  agentGets: "the quote and its lines",
  agentDoes: "answers in the page",
  youSee: "reply under your card",
  page: commentPage,
});

const stamps = ["👍", "👍", "👎", "👍"];
picture("p2-stamps.svg", {
  title: "You arm 👍 with Alt+5 and click block after block; the agent gets the stamps as one group and says what it read from them",
  youDo: "Alt+5 · click · click",
  agentGets: "the stamps, as one group",
  agentDoes: "reads your verdicts",
  youSee: "one line: what it got",
  page: browser(LINES.map(([y], i) => (stamps[i] ? emoji(stamps[i], 306, y + 8) : "")).join("") + bars(LINES.map(([y, width]) => [y, width - 24]), 320) +
    `<path d="M440 120v12l3-2.8 2 4 1.9-.9-2-3.9h4z" fill="${YOU}" stroke="${WHITE}" stroke-width=".8"/>` + emoji("👍", 456, 120, 10)),
});

picture("p3-rounds.svg", {
  title: "You mark changes and press Apply & review; the agent edits the file and opens round 2, where bars show what changed",
  youDo: ["✏️ 🗑️ ➕", "Apply & review"],
  agentGets: "your notes",
  agentDoes: ["edits the file,", "opens round 2"],
  youSee: "bars where it changed",
  page: browser(bars(LINES, 310) +
    `<rect x="298" y="82" width="4" height="11" rx="2" fill="#22c55e"/><rect x="298" y="98" width="4" height="11" rx="2" fill="#f59e0b"/><path d="M296 126h8" stroke="#ef4444" stroke-width="2.5" stroke-linecap="round"/>`, "round 2"),
});

picture("p4-seek.svg", {
  title: "You ask 🔍 Seek for every time limit; the agent highlights each one and lists them as a set in the left pane",
  youDo: "🔍 Seek: time limits",
  agentGets: "what to find",
  agentDoes: "highlights each one",
  youSee: ["a seek set in", "the left pane"],
  page: browser(
    `<rect x="291" y="56" width="40" height="107" class="chrome"/>` +
    [72, 88, 104].map((y) => `<circle cx="300" cy="${y}" r="3" fill="#3b82f6"/><rect x="307" y="${y - 2.5}" width="18" height="5" rx="2.5" class="bar"/>`).join("") +
    highlight(370, 84, 46, "#3b82f6") + highlight(339, 116, 40, "#3b82f6") + highlight(392, 132, 44, "#3b82f6") +
    bars(LINES.map(([y, width]) => [y, width - 40]), 340)),
});

picture("p5-runs.svg", {
  title: "You send with 🧊 Blank, 📁 Repo or 📝 Brief; a separate claude -p run answers under your card, and your session's context stays clean",
  youDo: "🧊 Blank · 📁 Repo · 📝 Brief",
  agentGets: ["your question", "and the file"],
  agentDoes: "answers on its own",
  youSee: "answer under your card",
  right: robot(AGENT_X, RUN, "Separate run", "claude -p, its own context"),
  page: browser(highlight(303, 84, 126, YOU) + bars(LINES.slice(0, 4)) +
    ["🧊", "📁", "📝"].map((glyph, i) => `<rect x="${306 + i * 40}" y="${134}" width="34" height="20" rx="5" class="chrome"/>` + emoji(glyph, 323 + i * 40, 148, 11)).join("")),
});

picture("p6-dictation.svg", {
  title: "You speak a comment and press ✨ Fix; the agent knows which words were spoken and suggests a correction for the misheard ones",
  youDo: "speak · ✨ Fix",
  agentGets: ["spoken and", "typed words, apart"],
  agentDoes: ["corrects the", "misheard words"],
  youSee: "a suggestion: Use it?",
  page: browser(bars(LINES.slice(0, 2)) +
    `<rect x="302" y="98" width="156" height="60" rx="6" class="win" stroke-width="1.2"/>` + emoji("🎤", 314, 115, 11) +
    `<rect x="326" y="108" width="112" height="7" rx="3.5" class="bar"/><path d="M326 120h112" stroke="${YOU}" stroke-width="1.5" stroke-dasharray="2 2.5"/>` +
    `<rect x="308" y="128" width="144" height="22" rx="4" fill="${AGENT}" fill-opacity=".12" stroke="${AGENT}" stroke-width="1"/>` + emoji("✨", 318, 143, 10) +
    `<rect x="328" y="136" width="80" height="6" rx="3" class="bar"/>` + text("Use", 432, 143, { size: 10, weight: 600 })),
});

const toggle = (y, on) =>
  `<rect x="420" y="${y - 2}" width="26" height="13" rx="6.5" ${on ? `fill="${SEE}"` : `class="bar"`}/><circle cx="${on ? 439 : 427}" cy="${y + 4.5}" r="4.5" fill="${WHITE}"/>` +
  (on ? `<rect x="415" y="${y - 7}" width="36" height="23" rx="11.5" fill="none" stroke="${SEE}" stroke-opacity=".45" stroke-width="2"/>` : "");

const chatChip = (x, glyph, state) =>
  `<rect x="${x}" y="60" width="40" height="12" rx="6" fill="${YOU}" fill-opacity=".15" stroke="${YOU}" stroke-width="1"/>` + emoji(glyph, x + 8, 69, 8) +
  `<rect x="${x + 15}" y="64" width="14" height="4" rx="2" class="bar"/>` + (state ? emoji(state, x + 35, 69, 7) : "");
const tableRow = (y) => [0, 1, 2].map((column) => `<rect x="${312 + column * 46}" y="${y}" width="36" height="6" rx="3" class="bar"/>`).join("");

picture("p8-around.svg", {
  title: "You ask to be taken to the table; the agent finds it and answers with edit-md show; the page scrolls there and flashes it, and each chat keeps its chip in the top bar",
  youDo: "“take me to the table”",
  agentGets: "where you want to go",
  agentDoes: "edit-md show",
  youSee: ["the page jumps there,", "the table flashes"],
  page: browser(chatChip(330, "❓", "●") + chatChip(376, "💬", "⏳") +
    `<rect x="306" y="84" width="120" height="7" rx="3.5" class="bar"/>` +
    `<rect x="304" y="100" width="146" height="46" rx="4" fill="${SEE}" fill-opacity=".1" stroke="${SEE}" stroke-width="2"/>` +
    `<rect x="299" y="95" width="156" height="56" rx="7" fill="none" stroke="${SEE}" stroke-opacity=".35" stroke-width="3"/>` +
    [108, 120, 132].map(tableRow).join("") + `<path d="M306 115h140M306 127h140" class="line" stroke-width=".8"/>`),
});

picture("p7-settings.svg", {
  title: "You ask for compact cards in plain words; the agent changes the setting, and the tick in ⚙ moves while you watch",
  youDo: "“compact cards, please”",
  agentGets: "your wish, in plain words",
  agentDoes: "edit-md settings --set",
  youSee: "the tick moves, live",
  page: browser([[70, 100, false], [92, 84, true], [114, 92, false], [136, 76, false]].map(([y, width, on]) => `<rect x="306" y="${y}" width="${width}" height="7" rx="3.5" class="bar"/>` + toggle(y, on)).join(""), "⚙ settings"),
});
