/* ============================================================
 * scripts/check/_helpers.js — 回归测试共享工具
 * 仅 Node.js 内置模块：fs / path / vm。
 * 被 data-check.js、generator-scenarios.js、industry-render.js 等 require。
 * ============================================================ */

const fs = require('fs');
const path = require('path');

/** 站点根目录（脚本在 scripts/check/，往上两级） */
const ROOT = path.resolve(__dirname, '..', '..') + path.sep;

/** 把 data/*.js 全部加载到一个 vm 上下文里，返回 { ctx, data }。 */
function loadData() {
  const files = [
    'data/atlas.js',
    'data/metrics.js',
    'data/pains.js',
    'data/industries.js',
  ];
  const src = files
    .map(f => fs.readFileSync(ROOT + f, 'utf8'))
    .join('\n') + '\n;globalThis.__DATA__ = { ATLAS, METRIC_MAP, METRICS, PAINS, INDUSTRY_PROFILES, INDUSTRY_MAP };';

  const ctx = { console };
  require('vm').createContext(ctx);
  require('vm').runInContext(src, ctx);

  return ctx.__DATA__;
}

/** 彩色日志（兼容非 TTY） */
const C = {
  reset: '\x1b[0m',
  ok: '\x1b[32m',
  fail: '\x1b[31m',
  info: '\x1b[36m',
  dim: '\x1b[2m',
};
function tty() { return process.stdout.isTTY; }
function ok(msg) { console.log((tty() ? C.ok : '') + '[OK] ' + msg + (tty() ? C.reset : '')); }
function fail(msg) { console.log((tty() ? C.fail : '') + '[FAIL] ' + msg + (tty() ? C.reset : '')); }
function info(msg) { console.log((tty() ? C.info : '') + '[..] ' + msg + (tty() ? C.reset : '')); }
function hdr(msg) { console.log('\n' + (tty() ? C.info : '') + '■ ' + msg + (tty() ? C.reset : '')); }

module.exports = { ROOT, loadData, ok, fail, info, hdr };
