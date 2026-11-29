import test from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_MOOD, appraise, decayMood, applyEvent, choose } from '../src/affect.js';

test('开心和累会往不同方向推', () => {
  const happy = appraise('今天好开心，谢谢你');
  const tired = appraise('加班到很晚，好累');
  assert.ok(happy.valence > 0);
  assert.ok(tired.energy < 0);
  assert.ok(tired.valence <= 0.1);
});

test('情绪会往基线回落', () => {
  const excited = { valence: 0.9, arousal: 0.9, energy: 0.8 };
  const later = decayMood(excited, 120);
  assert.ok(Math.abs(later.valence - DEFAULT_MOOD.valence) < Math.abs(excited.valence - DEFAULT_MOOD.valence));
});

test('事件推动情绪，但有边界', () => {
  const m = applyEvent(DEFAULT_MOOD, '气死了气死了气死了');
  assert.ok(m.valence < DEFAULT_MOOD.valence);
  assert.ok(m.valence >= -1 && m.arousal <= 1);
});

test('没精力时倾向低消耗动作', () => {
  const tired = { valence: 0, arousal: 0.2, energy: 0.1 };
  const pick = choose([
    { id: '出门', utility: 0.6, energyCost: 0.8 },
    { id: '躺着', utility: 0.5, energyCost: 0.05, comfort: true }
  ], tired);
  assert.equal(pick.id, '躺着');
});

test('低落时安慰类权重更高', () => {
  const low = { valence: -0.6, arousal: 0.3, energy: 0.5 };
  const pick = choose([
    { id: '讲笑话', utility: 0.5, play: true },
    { id: '抱抱', utility: 0.45, comfort: true, social: true }
  ], low);
  assert.equal(pick.id, '抱抱');
});
