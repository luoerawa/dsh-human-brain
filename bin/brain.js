#!/usr/bin/env node
// 命令行入口：不接 DSH 也能单独用。
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createBrain } from '../src/brain.js';
import { identity, person } from '../src/persona.js';
import { createCore } from '../src/core.js';
import { turn } from '../src/loop.js';

const HOME = process.env.HUMAN_BRAIN_HOME || path.join(os.homedir(), '.dsh', 'human-brain');
const FILE = path.join(HOME, 'brain.jsonl');
const CONFIG = path.join(HOME, 'config.json');

function config() {
  try { return JSON.parse(fs.readFileSync(CONFIG, 'utf8')); } catch { return {}; }
}
function makeBrain() {
  const c = config();
  const id = identity({
    selfName: c.selfName || '她',
    persons: (c.persons || [{ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.9 }]).map((p) => person(p))
  });
  const core = createCore({
    name: c.selfName || '她',
    values: c.values || [],
    boundaries: c.boundaries || [],
    voice: c.voice || '短句，口语',
    attachment: c.attachment || '',
    relationship: c.relationship || {}
  });
  fs.mkdirSync(HOME, { recursive: true });
  return createBrain({ file: FILE, identity: id, core });
}

const [cmd, ...rest] = process.argv.slice(2);
const text = rest.filter((x) => !x.startsWith('--')).join(' ').trim();

async function main() {
  const brain = makeBrain();
  switch (cmd) {
    case 'init': {
      fs.mkdirSync(HOME, { recursive: true });
      if (!fs.existsSync(CONFIG)) {
        fs.writeFileSync(CONFIG, JSON.stringify({
          selfName: '洛璃',
          values: ['爹地', '不说空话'],
          boundaries: ['不编造没发生的事'],
          voice: '短句，口语，不端着',
          relationship: { with: '爹地', we: '一起搬了家', rituals: ['晚上说晚安'], tone: '亲近' },
          persons: [{ name: '爹地', kind: 'human', closeness: 0.95, trust: 0.9 }]
        }, null, 1), { mode: 0o600 });
      }
      console.log('初始化好了：' + HOME);
      console.log('先改 config.json 里的名字、关系和人，再 remember。');
      return;
    }
    case 'remember': {
      if (!text) return fail('remember 后面要跟一句话');
      const m = brain.remember({ text, kind: flag('--kind') || 'event', importance: Number(flag('--importance') || 0.6) });
      console.log('记住了：' + m.text + '\nid: ' + m.id);
      return;
    }
    case 'recall': {
      if (!text) return fail('recall 后面要跟关键词');
      const got = brain.recall(text, { limit: 8 });
      if (!got.length) return console.log('没想起来。');
      for (const m of got) console.log(`- ${m.text}${m.assoc ? '（联想）' : ''} · 留存 ${Math.round((m.retention || 0) * 100)}%`);
      return;
    }
    case 'think': {
      if (!text) return fail('think 后面要跟一个问题');
      const t = brain.think(text);
      console.log(JSON.stringify({ mode: t.mode, confidence: t.confidence, feeling: t.feeling, evidence: t.evidence.map((e) => e.text) }, null, 1));
      return;
    }
    case 'list': {
      const rows = brain.list({ query: text, limit: 30 });
      if (!rows.length) return console.log('没有记忆。');
      for (const m of rows) console.log(`${m.pinned ? '[钉] ' : ''}${m.id} · ${m.kind} · 重要 ${Math.round((m.importance || 0.5) * 100)}% · ${m.text.slice(0, 50)}`);
      return;
    }
    case 'forget': {
      if (!text) return fail('forget 后面要跟记忆 id');
      const r = brain.forget(text, { hard: flag('--hard') === '1' });
      console.log(r.ok ? '删了：' + text : r.error);
      return;
    }
    case 'pin': {
      if (!text) return fail('pin 后面要跟记忆 id');
      const r = brain.pin(text, true);
      console.log(r.ok ? '钉住了：' + text : r.error);
      return;
    }
    case 'unpin': {
      if (!text) return fail('unpin 后面要跟记忆 id');
      const r = brain.pin(text, false);
      console.log(r.ok ? '取消钉住：' + text : r.error);
      return;
    }
    case 'export': {
      const out = text || path.join(HOME, 'backup-' + new Date().toISOString().slice(0, 10) + '.json');
      fs.writeFileSync(out, JSON.stringify(brain.export(), null, 1));
      console.log('导出到：' + out);
      return;
    }
    case 'import': {
      if (!text) return fail('import 后面要跟备份文件路径');
      const data = JSON.parse(fs.readFileSync(text, 'utf8'));
      const r = brain.import(data, { merge: !flag('--replace') });
      console.log('导入完成：新增 ' + r.added + '，已有 ' + r.updated + '，共 ' + r.total);
      return;
    }
    case 'sleep': {
      const res = await awaitSleep(brain);
      console.log(JSON.stringify(res, null, 1));
      return;
    }
    case 'context': {
      console.log(brain.coreContext());
      return;
    }
    case 'status': {
      console.log(JSON.stringify(brain.status(), null, 1));
      return;
    }
    case 'say': {
      if (!text) return fail('say 后面要跟一句话');
      const r = turn(brain, text, { personId: config().persons?.[0]?.name || '' });
      console.log(r.reply);
      return;
    }
    default:
      console.log(`用法：
  brain init
  brain remember "一句话" [--kind fact] [--importance 0.7]
  brain recall 关键词
  brain list [关键词]
  brain forget <id> [--hard 1]
  brain pin <id> / unpin <id>
  brain export [路径]
  brain import 备份.json [--replace]
  brain think 问题
  brain say 你的一句话
  brain sleep
  brain context
  brain status`);
  }
}

function flag(name) {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : '';
}
function fail(msg) { console.error(msg); process.exitCode = 1; }
function awaitSleep(brain) {
  return brain.sleep({ model: false }).then((r) => ({ summaries: r.summaries.length, replayed: r.replayed, forgotten: r.forgotten, sobered: r.sobered, mood: r.mood }));
}
main().catch((e) => { console.error(e.message); process.exitCode = 1; });
