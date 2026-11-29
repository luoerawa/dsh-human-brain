// 模型巩固：睡眠时把一组记忆压成一句“她自己的说法”。
// chat 是注入的，不绑定厂商：async (messages) => string。
// 失败就退回规则摘要，绝不因为模型挂了丢记忆。

import { consolidate } from './consolidate.js';

const SYSTEM = [
  '你在帮一个角色整理长期记忆。把下面几条压缩成一条她自己的记忆，不是会议纪要。',
  '要求：',
  '1. 第三人称，保留人物、时间关系、承诺和关键细节；',
  '2. 丢掉重复和无关紧要的修饰，长度不超过 120 字；',
  '3. 允许带上她当时的情绪，但不要编造原文没有的事实；',
  '4. 只输出摘要正文，不要解释、不要分点。'
].join('\n');

function groupPrompt(group) {
  return group.map((m, i) => `${i + 1}. [${new Date(m.createdAt).toISOString().slice(0, 16)}] ${m.text}`).join('\n');
}

export async function summarizeGroup(group, { chat } = {}) {
  if (typeof chat !== 'function') throw new Error('没有注入 chat');
  const out = await chat([
    { role: 'system', content: SYSTEM },
    { role: 'user', content: groupPrompt(group) }
  ]);
  const text = String(out || '').trim().replace(/^["“]|["”]$/g, '');
  if (!text || text.length < 6) throw new Error('摘要为空');
  return text.slice(0, 300);
}

// 把 consolidate() 分出来的组交给模型重写；模型失败时用规则摘要。
export async function consolidateWithModel(memories, { chat, now = Date.now(), minGroup = 3, windowMs = 6 * 3600000 } = {}) {
  const ruleSummaries = consolidate(memories, { now, minGroup, windowMs });
  const out = [];
  for (const summary of ruleSummaries) {
    const ids = new Set(summary.links || []);
    const group = memories.filter((m) => ids.has(m.id));
    let text = summary.text;
    let by = 'rule';
    if (typeof chat === 'function' && group.length) {
      try {
        text = await summarizeGroup(group, { chat });
        by = 'model';
      } catch { /* 模型挂了就用规则摘要 */ }
    }
    out.push({ ...summary, text, by });
  }
  return out;
}
