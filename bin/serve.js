#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBrainServer } from '../src/server.js';
import { sleepIfDue } from '../src/schedule-sleep.js';

const HOME = process.env.HUMAN_BRAIN_HOME || path.join(os.homedir(), '.dsh', 'human-brain');
const port = Number(process.env.BRAIN_PORT || 8137);
const token = process.env.BRAIN_TOKEN || '';
let config = {};
try { config = JSON.parse(fs.readFileSync(path.join(HOME, 'config.json'), 'utf8')); } catch {}
fs.mkdirSync(HOME, { recursive: true });
const { server, brain } = createBrainServer({ file: path.join(HOME, 'brain.jsonl'), config, token });
server.listen(port, '127.0.0.1', () => console.log(`human-brain http://127.0.0.1:${port}`));

// 每晚三点后自动整理一次；半小时看一次，睡过就不重复
setInterval(async () => {
  try {
    const st = brain.settings || {};
    if (st.autoSleep === false) return;
    const r = await sleepIfDue(brain, { hour: Number(st.sleepHour ?? process.env.BRAIN_SLEEP_HOUR ?? 3) });
    if (r) console.log('[human-brain] 睡了一觉，压缩', r.summaries.length, '条');
  } catch (e) { console.log('[human-brain] 自动整理失败：' + (e && e.message)); }
}, 30 * 60 * 1000);
