/* ============================================================
 * scripts/check/run-all.js
 * 一键入口：依次跑 4 份回归脚本，汇总结果。
 * 任一脚本 exit 1 → 整体 exit 1。
 *   node scripts/check/run-all.js
 *  ============================================================ */

const { spawnSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const ROOT = path.resolve(__dirname, '..', '..');
const scripts = [
  'data-check.js',
  'html-check.js',
  'link-check.js',
  'industry-render.js',
  'generator-scenarios.js',
];

function run(name) {
  return new Promise(resolve => {
    const full = path.join(__dirname, name);
    const st = fs.statSync(full);
    if (!st.isFile()) { resolve({ name, ok: false, stdout: '', stderr: '文件不存在' }); return; }

    const res = spawnSync(process.execPath, [full], {
      cwd: ROOT,
      timeout: 30000,
    });
    resolve({
      name,
      ok: res.status === 0,
      stdout: res.stdout ? res.stdout.toString() : '',
      stderr: res.stderr ? res.stderr.toString() : '',
    });
  });
}

async function main() {
  console.log('\x1b[36m%s\x1b[0m', '════════════════════════════════════════════');
  console.log('\x1b[36m%s\x1b[0m', '  制造业数字化手册 · 全量回归测试');
  console.log('\x1b[36m%s\x1b[0m', '════════════════════════════════════════════');

  const results = [];
  for (const name of scripts) {
    const r = await run(name);
    results.push(r);
    const icon = r.ok ? '\x1b[32m●\x1b[0m' : '\x1b[31m●\x1b[0m';
    console.log(icon + '  ' + name + '  ' + (r.ok ? 'OK' : 'FAIL'));
    if (r.stdout.trim()) process.stdout.write(r.stdout);
    if (r.stderr.trim()) process.stderr.write(r.stderr);
  }

  const ok = results.filter(r => r.ok).length;
  const fail = results.length - ok;
  console.log('\n────────────────────────────────────────────');
  console.log('结果：' + ok + ' / ' + results.length + ' 通过');
  if (fail === 0) {
    console.log('\x1b[32m%s\x1b[0m', '全部通过 ✓');
  } else {
    console.log('\x1b[31m%s\x1b[0m', fail + ' 个脚本失败 ✗');
    process.exit(1);
  }
}
main().catch(err => { console.error(err); process.exit(1); });
