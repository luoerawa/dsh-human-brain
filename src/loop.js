// 对话回路：把注意、想、回忆、说话、记忆串成一次真实回合。
// 目的不是代替模型，而是验证人格在多次会话后会不会漂。

import { appraise } from './affect.js';
import { recordExchange } from './bridge.js';

const REMEMBER = /(记住|记一下|记着|我叫|我喜欢|我讨厌|答应|说好)/;

export function intentOf(text) {
  const t = String(text || '');
  if (/(累|难过|烦|委屈|生气|撑不住|加班)/.test(t)) return 'comfort';
  if (/(开心|好消息|成功|过了|升职|中奖|太好了)/.test(t)) return 'celebrate';
  if (/(不要|别|不想|拒绝)/.test(t)) return 'refuse';
  if (/(你好|在吗|早|晚安|嗨)/.test(t)) return 'greet';
  if (REMEMBER.test(t)) return 'ack';
  return 'reply';
}

export function turn(brain, text, { personId = '', remember = true } = {}) {
  const heard = brain.hear(text);
  const thought = brain.think(text);
  const got = brain.recall(text, { limit: 5 });
  let intent = intentOf(text);
  // 只有在“只是普通接话”时才因为想不起来而说不知道；安慰、庆祝、打招呼不因为没记忆就冷掉
  if (intent === 'reply' && thought.needsCheck && thought.confidence < 0.3) intent = 'uncertain';
  const reply = brain.speak(intent, { personId, detail: intent === 'reply' ? pickDetail(got) : '' });
  if (remember) {
    recordExchange(brain, { userText: text, replyText: reply, personId });
  }
  brain.saveMood();
  return { reply, intent, thought, recalled: got.map((m) => m.id), mood: { ...brain.mood }, salience: heard.salience };
}

export function simulate(brain, script, { personId = '' } = {}) {
  const out = [];
  for (const text of script) out.push({ user: text, ...turn(brain, text, { personId }) });
  return out;
}

// 漂移检查：回复是否越来越长、越来越书面、装深沉，或者情绪基调突变。
export function driftReport(turns, { personId = '', brain = null } = {}) {
  const tones = turns.map((t) => (brain ? brain.tone(t.reply, { personId }) : { ok: true, issues: [] }));
  const bad = tones.filter((t) => !t.ok);
  const lengths = turns.map((t) => t.reply.length);
  const avg = lengths.reduce((a, b) => a + b, 0) / Math.max(1, lengths.length);
  return {
    turns: turns.length,
    badTone: bad.length,
    issues: [...new Set(bad.flatMap((t) => t.issues))],
    avgLength: Math.round(avg * 10) / 10,
    stable: bad.length === 0
  };
}

function pickDetail(got) {
  const m = got && got[0];
  if (!m) return '';
  return String(m.text || '').slice(0, 30);
}
