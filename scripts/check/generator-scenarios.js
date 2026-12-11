/* ============================================================
 * scripts/check/generator-scenarios.js
 * 建设清单生成器场景回归：跑真实 tools/generator.js
 * 用最小 DOM 桩 + 模拟点击流，解析输出 HTML 做断言。
 * 覆盖 12 个场景：离散/小微/集团、流程、行业版、集团+行业混合。
 * 关键断言（任一触发即失败）：
 *   - 有推荐、≤9 条、无重复、已具备系统不重复
 *   - 行业档案 → 走行业版路线、专属系统出现
 *   - 集团+行业 → 混合路线、首步含 MDM/BI/iPaaS
 * 零依赖；直接 `node scripts/check/generator-scenarios.js`。
 * ============================================================ */

const fs = require('fs');
const vm = require('vm');
const path = require('path');
const { ROOT, ok, fail, info, hdr } = require('./_helpers');

/* ---------- 最小 DOM 桩 ---------- */
function makeEl(id) {
  return {
    id, innerHTML: '', hidden: false, textContent: '', _l: {},
    addEventListener(t, f) { (this._l[t] = this._l[t] || []).push(f); },
    classList: { add() {}, remove() {}, toggle() {} },
    scrollIntoView() {},
    getAttribute() { return null; },
    setAttribute() {},
    closest() { return null; },
  };
}
function makeDocumentStub() {
  const ids = ['inputPanel', 'scaleOpts', 'industryOpts', 'foundationOpts', 'painOpts', 'painMsg',
    'existingOpts', 'generateBtn', 'resetBtn', 'result', 'printResult', 'editInput'];
  const els = {};
  ids.forEach(id => { els[id] = makeEl(id); });
  return {
    els,
    readyState: 'complete',
    querySelector(sel) { return els[sel.replace('#', '')] || null; },
    addEventListener() {},
  };
}
const documentStub = makeDocumentStub();
const ATLAS_HOLDER = {}; // vm 里 ATLAS 会挂到 globalThis

const src = ['data/atlas.js', 'data/metrics.js', 'data/pains.js', 'data/industries.js', 'tools/generator.js']
  .map(f => fs.readFileSync(ROOT + f, 'utf8'))
  .join('\n') + '\n;globalThis.__ATLAS__ = ATLAS;';

const ctx = {
  console,
  document: documentStub,
  window: { print() {}, scrollTo() {}, addEventListener() {} },
  Date, Math,
};
vm.createContext(ctx);
vm.runInContext(src, ctx);
ATLAS_HOLDER.map = ctx.__ATLAS__.systemMap;

/* ---------- 模拟交互 ---------- */
function fire(elId) {
  const el = documentStub.els[elId];
  const list = el._l.click || [];
  if (!list.length) throw new Error('no click listener on #' + elId);
  list.forEach(fn => fn({ target: el, preventDefault() {} }));
}
function pick(containerId, key) {
  const btn = {
    getAttribute(name) { return name === 'data-key' ? key : null; },
    closest() { return btn; },
  };
  (documentStub.els[containerId]._l.click || []).forEach(fn => fn({ target: btn, preventDefault() {} }));
}

/* ---------- 解析输出 ---------- */
function parse(html) {
  const route = (html.match(/建议路线：([^<]+)</) || [])[1] || '';
  const rows = html.split('<li class="rank-item">').filter(r => r.includes('p-tag'));
  const recs = rows.map(r => ({
    p: (r.match(/p-tag (p\d)/) || [])[1],
    abbr: (r.match(/class="abbr">([^<]+)/) || [])[1],
    stage: ((r.match(/rank-meta">[\s\S]*?·\s(第 \d 步[^<]*)</) || [])[1] || '').trim(),
  }));
  const mStart = html.indexOf('用这些指标验收');
  const mFoot = html.indexOf('<div class="result-foot">');
  const mEnd = Math.min(...[mFoot, html.length].filter(i => i > -1));
  const seg = html.slice(mStart, mEnd > -1 ? mEnd : html.length);
  const metrics = [...seg.matchAll(/<strong>([^<]+)<\/strong>/g)].map(x => x[1]);
  return { route, recs, metrics };
}

/* ---------- 场景 ---------- */
const SCENARIOS = [
  { key: 'S1',  title: '中型离散 · 局部信息化 · 三痛',      scale: 'grow',     industry: 'discrete',   foundation: 'partial', pains: ['inventory','visibility','planning'], existing: ['erp'] },
  { key: 'S2',  title: '小微 · 基础薄弱 · 无系统',          scale: 'small',    industry: 'discrete',   foundation: 'weak',    pains: ['inventory','scattered'],            existing: [] },
  { key: 'S3',  title: '集团多基地 · 主链路已通 · 成本数据', scale: 'group',    industry: 'electronics', foundation: 'solid',  pains: ['costing','scattered','downtime'],   existing: ['erp','mes','wms','scada'] },
  { key: 'S4',  title: '医药 · 局部 · 质量+停机',           scale: 'grow',     industry: 'pharma',     foundation: 'partial', pains: ['quality','downtime'],               existing: ['erp','scada'] },
  { key: 'S5',  title: '电子 · 主链路 · 质量+计划',         scale: 'grow',     industry: 'electronics', foundation: 'solid',   pains: ['quality','planning'],               existing: ['erp','mes'] },
  { key: 'S6',  title: '医药行业版 · 局部',                 scale: 'grow',     industry: 'pharma',     foundation: 'partial', pains: ['quality','downtime'],               existing: ['erp','scada'] },
  { key: 'S7',  title: '电子行业版 · 基础薄弱',             scale: 'grow',     industry: 'electronics', foundation: 'weak',   pains: ['quality','visibility'],             existing: ['erp'] },
  { key: 'S8',  title: '钢铁行业版 · 局部 · 停机+成本',     scale: 'group',    industry: 'steel',      foundation: 'partial', pains: ['downtime','costing'],               existing: ['erp','dcs'] },
  { key: 'S9',  title: '集团+医药 混合',                    scale: 'group',    industry: 'pharma',     foundation: 'partial', pains: ['quality','scattered'],              existing: ['erp','mes'] },
  { key: 'S11', title: '汽车零部件行业版',                   scale: 'grow',     industry: 'auto',       foundation: 'partial', pains: ['quality','planning'],               existing: ['erp','mes'] },
  { key: 'S12', title: '集团+汽车零部件 混合',               scale: 'group',    industry: 'auto',       foundation: 'solid',   pains: ['downtime','quality'],               existing: ['erp','mes','qms'] },
];

function run(sc) {
  fire('resetBtn');
  pick('scaleOpts', sc.scale);
  pick('industryOpts', sc.industry);
  pick('foundationOpts', sc.foundation);
  sc.pains.forEach(p => pick('painOpts', p));
  sc.existing.forEach(id => pick('existingOpts', id));
  fire('generateBtn');
  return parse(documentStub.els.result.innerHTML);
}

/* ---------- 主流程 ---------- */
function main() {
  hdr('generator-scenarios · 建设清单生成器 11 场景');
  const results = SCENARIOS.map(sc => ({ sc, out: run(sc) }));
  const issues = [];

  const profNames = { pharma: '医药', electronics: '电子', steel: '钢铁', auto: '汽车' };

  results.forEach(({ sc, out }) => {
    info(sc.key + '  →  ' + out.route + '  (' + out.recs.length + ' 条推荐)');

    // 通用
    if (!out.recs.length) issues.push(sc.key + '  无推荐');
    if (out.recs.length > 9) issues.push(sc.key + '  推荐超过 9 条 (' + out.recs.length + ')');
    const dup = out.recs.map(r => r.abbr).filter((v, i, a) => a.indexOf(v) !== i);
    if (dup.length) issues.push(sc.key + '  重复系统: ' + dup.join(','));

    // 已具备系统不重复推荐
    const existAbbr = sc.existing.map(id => ATLAS_HOLDER.map[id] && ATLAS_HOLDER.map[id].abbr);
    const overlap = out.recs.filter(r => existAbbr.includes(r.abbr)).map(r => r.abbr);
    if (overlap.length) issues.push(sc.key + '  已具备系统仍被推荐: ' + overlap.join(','));

    if (!out.metrics.length) issues.push(sc.key + '  无指标');

    // 行业版路线
    const hasProfile = ['pharma', 'electronics', 'steel', 'auto'].includes(sc.industry);
    if (hasProfile && !out.route.includes(profNames[sc.industry])) {
      issues.push(sc.key + '  未走行业版路线（实际：' + out.route + '）');
    }
    if (!hasProfile && sc.scale === 'group' && out.route.indexOf('集团') < 0) {
      issues.push(sc.key + '  纯集团未走集团路线（实际：' + out.route + '）');
    }

    // 专属系统断言
    if (sc.industry === 'pharma'   && !out.recs.some(r => r.abbr === 'GMP'))     issues.push(sc.key + '  医药版缺 GMP');
    if (sc.industry === 'steel'    && !out.recs.some(r => r.abbr === 'MES-L3'))  issues.push(sc.key + '  钢铁版缺 MES-L3');
    if (sc.industry === 'auto'     && !out.recs.some(r => r.abbr === 'SPC'))     issues.push(sc.key + '  汽车版缺 SPC');

    // 集团 + 行业混合
    if (hasProfile && sc.scale === 'group') {
      if (!out.route.includes('集团')) issues.push(sc.key + '  集团+行业未合并（实际：' + out.route + '）');
      const first = out.recs.filter(r => r.stage === '第 1 步').map(r => r.abbr);
      if (!first.some(a => ['MDM', 'BI', 'iPaaS'].includes(a))) {
        issues.push(sc.key + '  集团首步缺 MDM/BI/iPaaS（实际：' + first.join(',') + '）');
      }
    }
  });

  hdr('汇总');
  (issues.length ? fail : ok)('generator-scenarios：11 场景，问题 ' + issues.length);
  issues.forEach(fail);
  process.exit(issues.length ? 1 : 0);
}
main();
