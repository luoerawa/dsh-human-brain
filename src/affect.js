// 情绪层：不是“识别情绪”的模型，而是一个会衰减、会被事件推动的状态机。
// 先做三维：愉悦 valence、唤醒 arousal、精力 energy，取值 -1..1。

export const DEFAULT_MOOD = { valence: 0.1, arousal: 0.3, energy: 0.6 };

const LEX = [
  { re: /(开心|高兴|喜欢|爱|太好了|哈哈|嘿嘿|棒|可爱)/g, v: 0.35, a: 0.25, e: 0.1 },
  { re: /(难过|伤心|哭|委屈|失落|孤独)/g, v: -0.35, a: 0.05, e: -0.15 },
  { re: /(生气|烦|滚|讨厌|气死|火大)/g, v: -0.3, a: 0.4, e: 0.05 },
  { re: /(累|困|加班|熬夜|没力气|撑不住)/g, v: -0.1, a: -0.2, e: -0.35 },
  { re: /(怕|吓|紧张|慌|担心)/g, v: -0.2, a: 0.35, e: -0.1 },
  { re: /(谢谢|晚安|早安|想你|抱抱|摸摸)/g, v: 0.25, a: 0.05, e: 0.1 }
];

export function appraise(text) {
  const s = String(text || '');
  let v = 0, a = 0, e = 0;
  for (const row of LEX) {
    const hits = (s.match(row.re) || []).length;
    if (!hits) continue;
    v += row.v * Math.min(3, hits);
    a += row.a * Math.min(3, hits);
    e += row.e * Math.min(3, hits);
  }
  if (/[!！]{2,}/.test(s)) a += 0.2;
  if (/[?？]{2,}/.test(s)) a += 0.1;
  return { valence: clamp(v), arousal: clamp(a), energy: clamp(e) };
}

// 情绪会往基线回落；半衰期约 20 分钟
export function decayMood(mood, minutes = 0, baseline = DEFAULT_MOOD) {
  const k = Math.pow(0.5, Math.max(0, minutes) / 20);
  return {
    valence: round(baseline.valence + (mood.valence - baseline.valence) * k),
    arousal: round(baseline.arousal + (mood.arousal - baseline.arousal) * k),
    energy: round(baseline.energy + (mood.energy - baseline.energy) * k)
  };
}

export function applyEvent(mood, text, baseline = DEFAULT_MOOD) {
  const ev = appraise(text);
  // 正负都很容易被拉，但精力掉得更快、回升更慢
  const next = {
    valence: clamp(mood.valence + ev.valence * 0.45),
    arousal: clamp(mood.arousal + ev.arousal * 0.35),
    energy: clamp(mood.energy + ev.energy * (ev.energy < 0 ? 0.5 : 0.25))
  };
  return decayMood(next, 0, baseline);
}

// 选择行动：情绪不替你做决定，只改权重。
// options: [{ id, utility, energyCost?, social?, risk? }]
export function choose(options, mood = DEFAULT_MOOD) {
  if (!Array.isArray(options) || !options.length) return null;
  const needRest = mood.energy < 0.35;
  const lowMood = mood.valence < -0.2;
  const highArousal = mood.arousal > 0.65;
  let best = null, bestScore = -Infinity;
  for (const o of options) {
    let s = Number(o.utility) || 0;
    const cost = Number(o.energyCost) || 0;
    s -= cost * (needRest ? 1.6 : 0.7);          // 没精力时更抗拒费劲的事
    if (o.social) s += 0.2 * Math.max(0, mood.valence); // 心情好更愿意亲近
    if (o.comfort) s += lowMood ? 0.5 : 0;        // 低落时更想做安慰类动作
    if (o.play) s += mood.valence > 0.2 && !needRest ? 0.3 : -0.2;
    if (o.risk) s -= o.risk * (highArousal ? 1.2 : 1);  // 激动时更容易冒险
    if (s > bestScore) { bestScore = s; best = o; }
  }
  return { ...best, score: round(bestScore) };
}

function clamp(v) { return round(Math.max(-1, Math.min(1, Number(v) || 0))); }
function round(v) { return Math.round(v * 1000) / 1000; }
