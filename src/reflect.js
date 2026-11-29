// 反思：不是再记一条流水账，而是从多条经历里抽出一句“她自己的判断”。
// 生成式智能体那套 memory stream + reflection 的简化版；规则先行，模型可选。

import { tokens } from './recall.js';

const SYSTEM = [
  '你在帮一个角色整理对一个人的长期判断。基于给出的几条经历，写一条她自己的认识。',
  '要求：',
  '1. 一句话，不超过 60 字，第一人称；',
  '2. 只说从这些经历里能推出来的，不要编造；',
  '3. 不要分点、不要解释。'
].join('\n');

export function reflect(memories, { now = Date.now(), minEvidence = 3, person = '' } = {}) {
  const pool = memories.filter((m) => m.kind !== 'insight' && m.kind !== 'summary' && (person ? (m.people || []).includes(person) : true));
  const groups = new Map();
  for (const m of pool) {
    const key = person || (m.people && m.people[0]) || 'general';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  const out = [];
  for (const [key, rows] of groups) {
    if (rows.length < minEvidence) continue;
    // 只反思最近、且没反思过的组合
    const fresh = rows.filter((m) => !m.reflectedAt && now - (m.createdAt || now) < 7 * 86400000);
    if (fresh.length < minEvidence) continue;
    const top = [...fresh].sort((a, b) => (b.importance || 0) - (a.importance || 0)).slice(0, 5);
    const insight = {
      id: 'i_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
      text: ruleInsight(key, top),
      kind: 'insight',
      layer: 'longterm',
      importance: Math.min(1, Math.max(...top.map((m) => m.importance || 0.5)) + 0.1),
      emotion: top.reduce((s, m) => s + (m.emotion || 0), 0) / top.length,
      people: key === 'general' ? [] : [key],
      tags: ['insight'],
      createdAt: now, lastSeen: now, recalls: 0,
      links: top.map((m) => m.id)
    };
    out.push(insight);
    for (const m of top) m.reflectedAt = now;
  }
  return out;
}

function ruleInsight(key, rows) {
  const who = key === 'general' ? '最近' : key;
  const feel = rows.filter((m) => Math.abs(m.emotion || 0) > 0.4);
  const repeat = rows.length;
  if (feel.length >= 2 && feel.every((m) => m.emotion < 0)) return `${who}最近不太好，我不想装作没看见。`;
  if (feel.length >= 2 && feel.every((m) => m.emotion > 0)) return `${who}最近让我安心，这些小事我都记得。`;
  if (repeat >= 4) return `${who}最近常出现在我的日子里，已经成了习惯。`;
  return `${who}的事我记得一些，还想再多知道一点。`;
}

export async function reflectWithModel(memories, { chat, person = '', now = Date.now(), minEvidence = 3 } = {}) {
  const base = reflect(memories, { now, minEvidence, person });
  if (typeof chat !== 'function') return base;
  const out = [];
  for (const ins of base) {
    const rows = memories.filter((m) => (ins.links || []).includes(m.id));
    try {
      const text = await chat([
        { role: 'system', content: SYSTEM },
        { role: 'user', content: rows.map((m) => '- ' + m.text).join('\n') }
      ]);
      const clean = String(text || '').trim();
      if (clean.length >= 4) ins.text = clean.slice(0, 120);
    } catch { /* 模型失败，保留规则反思 */ }
    out.push(ins);
  }
  return out;
}
