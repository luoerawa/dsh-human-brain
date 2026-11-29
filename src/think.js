// 思考层：工作记忆容量有限，先快后慢；不确定就说不确定。
// 不是假装有意识，是把“注意—提取—校验—置信”做成可跑的流程。

export function workspace({ capacity = 4, now = Date.now() } = {}) {
  const slots = [];
  return {
    capacity,
    add(item, { focus = 0, at = now } = {}) {
      const slot = { item, focus: clamp01(focus), at, used: 0 };
      slots.push(slot);
      while (slots.length > capacity) {
        // 先丢最低焦点、最旧的
        let idx = 0, worst = Infinity;
        for (let i = 0; i < slots.length; i++) {
          const s = slots[i];
          const w = s.focus * 2 - (at - s.at) / 60000;
          if (w < worst) { worst = w; idx = i; }
        }
        slots.splice(idx, 1);
      }
      return slot;
    },
    decay(minutes = 1, at = now) {
      for (const s of slots) if (at - s.at > minutes * 60000) s.focus *= 0.5;
      return slots;
    },
    contents() { return slots.map((s) => s.item); }
  };
}

// 快速提取：可用性启发。最近、情绪强、被提得多的先冒出来。
export function fastRecall(memories, query, { now = Date.now(), limit = 5 } = {}) {
  const q = String(query || '');
  const scored = memories.map((m) => {
    const overlap = keywordOverlap(q, m.text);
    const age = Math.max(0, now - (m.lastSeen || m.createdAt || now)) / 3600000;
    const availability = 1 / (1 + age / 24) + Math.abs(m.emotion || 0) * 0.3 + (m.recalls || 0) * 0.05;
    return { m, score: overlap * 3 + availability, overlap };
  }).sort((a, b) => b.score - a.score);
  return scored.slice(0, limit).map((x) => ({ ...x.m, _score: round(x.score), _overlap: x.overlap }));
}

// 慢想：拿到证据后做冲突检查；证据少或有矛盾就不装懂。
export function deliberate({ question, memories = [], mood = null, workspace: ws = null } = {}) {
  const fast = fastRecall(memories, question, { limit: 6 });
  const strong = fast.filter((m) => (m._overlap || 0) >= 2);
  const partial = fast.filter((m) => (m._overlap || 0) === 1);
  const conflicts = findConflicts(strong);
  const evidence = strong.map((m) => ({ id: m.id, text: m.text, score: m._score }));

  let mode = 'fast', confidence = 0.75, needsCheck = false, feeling = '';
  if (conflicts.length) { mode = 'slow'; confidence = 0.35; needsCheck = true; feeling = '两段记忆对不上，我得先确认。'; }
  else if (!strong.length && partial.length) { mode = 'slow'; confidence = 0.25; needsCheck = true; feeling = '有点印象，但想不全。'; }
  else if (!strong.length) { mode = 'slow'; confidence = 0.1; needsCheck = true; feeling = '这件事我没有记忆。'; }
  else if (strong.length === 1) { confidence = Math.min(0.9, 0.55 + Math.max(0, (strong[0]._overlap || 0) - 2) * 0.08); }
  else { confidence = Math.min(0.92, 0.6 + strong.length * 0.06 - conflicts.length * 0.15); }
  // 记忆自己标记过「被反复追问」「情绪太强细节易丢」，回答就更保守（Loftus 1974 / McGaugh 2004）
  try {
    const shaky = strong.filter((m) => m && (m.uncertain || m.detailLossy));
    if (shaky.length) {
      confidence -= 0.12 * Math.min(2, shaky.length);
      if (!feeling) feeling = shaky.some((m) => m.detailLossy)
        ? '那天的情绪太强，细节我记得没那么准。'
        : '这件事被问过好几次，我怕自己记岔了。';
    }
  } catch {}

  if (mood && (mood.valence < -0.4 || mood.energy < 0.3)) {
    confidence = Math.max(0.05, confidence - 0.08); // 状态差时对自己的判断更保守
  }
  return {
    mode, evidence, conflicts, confidence: round(confidence), needsCheck,
    feeling, tipOfTongue: !strong.length && partial.length > 0
  };
}

// 重构：记忆不是录像。缺的部分允许补，但必须标不确定，不能当成真的。
export function reconstruct(memory, { schema = [] } = {}) {
  const known = String(memory.text || '');
  const missing = schema.filter((k) => !known.includes(k));
  return {
    text: known,
    filled: missing.map((k) => ({ field: k, value: null, uncertain: true })),
    uncertain: missing.length > 0
  };
}

function findConflicts(items) {
  const out = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      if (contradicts(items[i].text, items[j].text)) out.push([items[i].id, items[j].id]);
    }
  }
  return out;
}

const NEG = ['没', '不', '别', '取消', '不是', '没有', '拒绝'];
function contradicts(a, b) {
  const ta = String(a || ''), tb = String(b || '');
  if (!ta || !tb) return false;
  const sa = new Set(ta.split(''));
  let common = 0;
  for (const c of new Set(tb.split(''))) if (sa.has(c)) common++;
  if (common < 4) return false;
  const na = NEG.some((w) => ta.includes(w));
  const nb = NEG.some((w) => tb.includes(w));
  return na !== nb;
}

function keywordOverlap(q, text) {
  const a = new Set(String(q || '').replace(/[^\u4e00-\u9fa5a-z0-9]/g, '').split('').filter(Boolean));
  let n = 0;
  for (const c of new Set(String(text || ''))) if (a.has(c)) n++;
  return n;
}
function clamp01(v) { return Math.min(1, Math.max(0, Number(v) || 0)); }
function round(v) { return Math.round(v * 1000) / 1000; }
