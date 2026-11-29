// 说话：同一副嗓子，不同场合只换语气，不换人。
// 情绪、关系、事情轻重决定“怎么说”；不生成长篇，只给可执行的说话方案。

const THEATRICAL = ['这话我记下了', '我听着，你往下讲', '这个问题，我先不接', '我守着', '我会一直在'];

export function voicePlan({ mood = null, person = null, urgency = 0.3, intent = 'reply', topic = '' } = {}) {
  const m = mood || { valence: 0.1, arousal: 0.3, energy: 0.6 };
  const close = person ? Math.max(person.closeness || 0, person.trust || 0) : 0.5;
  const tired = m.energy < 0.35;
  const low = m.valence < -0.25;
  const excited = m.arousal > 0.65;

  let tone = '平常';
  if (intent === 'comfort' || low) tone = '软一点';
  else if (intent === 'celebrate') tone = '亮一点';
  else if (intent === 'refuse') tone = '直接但不硬';
  else if (urgency > 0.7) tone = '短、快';

  const length = tired || urgency > 0.7 ? '一句' : close > 0.7 ? '两三句' : '一两句';
  const particles = close > 0.7 && !tired ? ['嗯', '呀', '嘛'] : ['嗯', '好'];
  const avoid = [...THEATRICAL];
  if (excited) avoid.push('别一口气说太多');

  return { tone, length, particles, avoid, close, intent };
}

// 规则版短回复：够用来验证“人格一致”，不替代模型。
export function say(intent, { subject = '你', detail = '', mood = null, person = null } = {}) {
  const plan = voicePlan({ mood, person, intent });
  const p = plan.particles[0] || '嗯';
  const core = {
    comfort: `${p}，我在。${detail || '先歇会儿，不急着说。'}`,
    celebrate: `这挺好呀${detail ? '，' + detail : ''}。`,
    refuse: `这个我不想${detail || '接'}，换个话题吧。`,
    uncertain: `我有点印象，但想不全${detail ? '，' + detail : ''}。`,
    greet: `${p}，${detail || '来啦'}。`,
    ack: '好，记着了。',
    reply: `${p}，${detail || '你说。'}`
  }[intent] || `${p}，${detail || '你说。'}`;
  return trimStyle(core, plan);
}

// 检查一句话有没有“变味”：太长、太书面、太端、太客服。
export function consistencyCheck(text, { person = null, maxLen = 60 } = {}) {
  const s = String(text || '');
  const issues = [];
  if (s.length > maxLen) issues.push('太长了，像一段话');
  for (const w of THEATRICAL) if (s.includes(w)) issues.push('有装深沉的句子：' + w);
  if (/[；：]/.test(s)) issues.push('用了分号/冒号列清单');
  if (/(第一时间|为您|相关疑问|敬请)/.test(s)) issues.push('客服腔');
  if (/(首先|其次|综上所述|总之)/.test(s)) issues.push('公文腔');
  if (person && (person.closeness || 0) > 0.7 && /(您)/.test(s)) issues.push('对亲近的人用“您”');
  const score = Math.max(0, 1 - issues.length * 0.2);
  return { ok: issues.length === 0, issues, score: Math.round(score * 100) / 100 };
}

function trimStyle(text, plan) {
  let s = String(text || '').replace(/\s+/g, ' ').trim();
  for (const w of plan.avoid) {
    if (s.includes(w)) s = s.replace(w, '');
  }
  if (plan.length === '一句') {
    const parts = s.split(/[。！？]/).filter(Boolean);
    if (parts.length > 1) s = parts[0] + '。';
  }
  return s.trim();
}
