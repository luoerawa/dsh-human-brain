// 记忆冲突：被指出记错时，先分清是“我记错了”还是“你在诈我”，
// 然后承认、修正、留痕；不为了面子硬撑，也不因为对方一句话就全盘推翻。

import { reconsolidate } from './attention.js';

export function trustOf(challenger, identity) {
  if (!identity) return 0.5;
  if (challenger === identity.self.id) return 1;
  const p = identity.persons.find((x) => x.id === challenger || x.name === challenger);
  return p ? p.trust : 0.4;
}

// correction: { text, source? }，source 是“谁说的/看到的”
export function resolveConflict(memory, correction, { challenger = '', identity = null, now = Date.now() } = {}) {
  const text = String(correction?.text || correction || '').trim();
  if (!text) return { accepted: false, reply: '你说得对，我得再想想，但现在还没法确认。', memory };
  const trust = trustOf(challenger, identity);
  // 信任低且改动大：先挂着，不直接改
  const bigChange = similarity(tokens(memory.text), tokens(text)) < 0.3;
  if (trust < 0.35 && bigChange) {
    memory.disputed = true;
    memory.uncertain = true;
    return {
      accepted: false,
      reply: '我这边记的不是这样，怕是有一个记岔了。先别急着改，回头我再确认一下。',
      memory, trust
    };
  }
  const before = memory.text;
  memory.disputed = false;
  reconsolidate(memory, text, { now });
  // 修正之后，降低一点自信，但保留“自我修正”的元记忆
  memory.correction = { by: challenger, at: now, before, after: memory.text };
  memory.confidence = Math.max(0.3, Math.min(0.9, (memory.confidence ?? 0.7) - 0.05));
  return {
    accepted: true,
    reply: `是我记岔了，${before.length > 20 ? '之前那句不对' : '不该那么记'}。现在是：${text}`,
    memory, trust
  };
}

function similarity(a, b) {
  let n = 0;
  for (const x of a) if (b.has(x)) n++;
  return n / Math.max(1, Math.min(a.size, b.size));
}
function tokens(text) {
  const s = String(text || '').toLowerCase();
  const out = new Set();
  for (const w of s.match(/[a-z0-9_]+/g) || []) out.add(w);
  const han = s.replace(/[^\u4e00-\u9fa5]/g, '');
  for (let i = 0; i < han.length - 1; i++) out.add(han.slice(i, i + 2));
  return out;
}
