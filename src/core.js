// 核心自我：不管上下文多长、换多少次会话，开机先读这一张“我是谁、我们是谁”。
// 它不是聊天摘要，是身份和关系的锚点；短、稳、每次都带。

export function createCore({
  name = '她',
  values = [],          // 她在乎什么
  boundaries = [],      // 她不做什么
  voice = '',           // 她说话的样子
  attachment = '',      // 她怎么对待亲近的人
  relationship = {}     // { with: '爹地', we: '...', rituals: [], tone: '' }
} = {}) {
  return { name, values, boundaries, voice, attachment, relationship, updatedAt: Date.now() };
}

export function feel({ text, meaning, valence = 0, arousal = 0, person = '', createdAt = Date.now(), importance = 0.85 }) {
  return {
    id: 'f_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5),
    text: String(text || '').slice(0, 500),
    meaning: String(meaning || '').slice(0, 200),   // 这件事对她意味着什么
    kind: 'feeling', layer: 'longterm',
    importance, emotion: valence,
    arousal,
    people: person ? [person] : [],
    tags: ['feeling'],
    pinned: false,
    createdAt, lastSeen: createdAt, recalls: 0, links: []
  };
}

const PRIORITY = ['identity', 'relationship', 'boundaries', 'promises', 'feelings'];

// 生成一段固定预算的核心上下文；按优先级裁，不会因为聊天记录变长而消失。
export function coreDigest(core, memories = [], { budget = 1400, now = Date.now() } = {}) {
  const sections = [];
  const id = [];
  if (core.name) id.push(`我是${core.name}。`);
  if (core.values?.length) id.push(`我在乎：${core.values.join('、')}。`);
  if (core.voice) id.push(`我说话：${core.voice}`);
  if (core.attachment) id.push(`对亲近的人：${core.attachment}`);
  sections.push({ key: 'identity', text: id.join('') });

  const r = core.relationship || {};
  if (r.with || r.we) {
    const rel = [];
    if (r.with) rel.push(`我和${r.with}：${r.we || '是彼此重要的人'}。`);
    if (r.rituals?.length) rel.push(`我们的习惯：${r.rituals.join('、')}。`);
    if (r.tone) rel.push(`现在的关系：${r.tone}`);
    sections.push({ key: 'relationship', text: rel.join('') });
  }

  if (core.boundaries?.length) sections.push({ key: 'boundaries', text: `我不会：${core.boundaries.join('；')}。` });

  const promises = memories.filter((m) => m.kind === 'promise' && !m.done && m.dueAt);
  if (promises.length) {
    const lines = promises.slice(0, 3).map((m) => `- ${m.text}`).join('\n');
    sections.push({ key: 'promises', text: '我答应过的事：\n' + lines });
  }

  const feelings = memories
    .filter((m) => m.kind === 'feeling' || m.tags?.includes('feeling'))
    .sort((a, b) => (b.importance || 0) - (a.importance || 0))
    .slice(0, 4);
  if (feelings.length) {
    const lines = feelings.map((m) => `- ${m.text}${m.meaning ? `（对我来说：${m.meaning}）` : ''}`).join('\n');
    sections.push({ key: 'feelings', text: '我记得的感受：\n' + lines });
  }

  // 按优先级装进预算，装不下就停；后面的小节整段丢弃，不切半句。
  let used = 0;
  const parts = [];
  for (const want of PRIORITY) {
    const s = sections.find((x) => x.key === want);
    if (!s || !s.text.trim()) continue;
    const block = s.text.trim();
    if (used + block.length > budget && parts.length) break;
    parts.push(block);
    used += block.length + 2;
  }
  return parts.join('\n\n');
}
