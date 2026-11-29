// 叙事自我：人不只记得一串事，还会把它们讲成“我们怎么走到今天”。
// 这里按时间断层分章，挑出转折点，生成一段可放进核心上下文的短叙事。

import { retention } from './decay.js';

const GAP = 14 * 86400000;

export function buildNarrative(memories = [], { now = Date.now(), maxChapters = 6 } = {}) {
  const eps = memories
    .filter((m) => ['event', 'feeling', 'promise', 'insight', 'summary'].includes(m.kind))
    .filter((m) => m.text)
    .sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0));
  if (!eps.length) return { chapters: [], arc: '' };

  const chapters = [];
  let cur = [];
  for (const m of eps) {
    const last = cur[cur.length - 1];
    if (last && (m.createdAt - last.createdAt > GAP || !sameCast(last, m))) {
      chapters.push(makeChapter(cur));
      cur = [];
    }
    cur.push(m);
  }
  if (cur.length) chapters.push(makeChapter(cur));

  const trimmed = chapters.slice(-maxChapters);
  const arc = trimmed.map((c) => c.title).join(' → ');
  return { chapters: trimmed, arc };
}

function makeChapter(rows) {
  const from = rows[0].createdAt, to = rows[rows.length - 1].createdAt;
  const people = [...new Set(rows.flatMap((m) => m.people || []))];
  const peak = [...rows].sort((a, b) => score(b) - score(a))[0];
  return {
    title: chapterTitle(rows, people, peak),
    from, to,
    people,
    episodes: rows.map((m) => m.id),
    turningPoint: peak ? peak.id : '',
    summary: rows.map((m) => m.text).join('；').slice(0, 200)
  };
}

function chapterTitle(rows, people, peak) {
  const who = people.length ? people.join('、') : '我们';
  const neg = rows.filter((m) => (m.emotion || 0) < -0.3).length;
  const pos = rows.filter((m) => (m.emotion || 0) > 0.3).length;
  const p = peak && peak.text ? peak.text.slice(0, 14) : '';
  if (neg > pos) return `${who}不太好过的一段${p ? '：' + p : ''}`;
  if (pos > neg) return `${who}在一起挺踏实的一段${p ? '：' + p : ''}`;
  return `${who}的一段日子${p ? '：' + p : ''}`;
}

function sameCast(a, b) {
  const A = (a.people || []).slice().sort().join(',');
  const B = (b.people || []).sort().join(',');
  return !A || !B || A === B;
}
function score(m) {
  return (m.importance || 0.5) + Math.abs(m.emotion || 0) * 0.5 + (m.kind === 'promise' ? 0.4 : 0);
}

// 压成一段能塞进核心上下文的“我们的故事”，按预算裁章。
export function narrativeCard(narrative, { budget = 260 } = {}) {
  if (!narrative || !narrative.chapters.length) return '';
  const parts = [];
  let used = 0;
  for (const c of [...narrative.chapters].reverse()) {
    const line = `- ${c.title}`;
    if (used + line.length > budget) break;
    parts.unshift(line);
    used += line.length + 1;
  }
  return parts.length ? '我们的故事：\n' + parts.join('\n') : '';
}
