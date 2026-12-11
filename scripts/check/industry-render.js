/* ============================================================
 * scripts/check/industry-render.js
 * 行业版页面 app.js 深链渲染回归
 * 用最小 DOM 桩分别加载四个深链（#pharma/#electronics/#steel/#auto），
 * 检查 tab 激活、标题、副标题、四步走法、专属系统、验收指标、硬约束、集团提示条。
 * 零依赖；直接 `node scripts/check/industry-render.js`。
 * ============================================================ */

const fs = require('fs');
const vm = require('vm');
const { ROOT, loadData, ok, fail, info, hdr } = require('./_helpers');

function runOne(hash) {
  const data = loadData();
  // 最小 DOM 桩
  const els = {};
  ['#tabs', '#profile', '#printBtn'].forEach(s => {
    els[s] = { innerHTML: '', textContent: '', addEventListener() {}, getAttribute() { return null; } };
  });
  const doc = { querySelector: (s) => els[s] || { innerHTML: '', addEventListener() {} }, title: '' };
  const loc = { hash: hash };
  const ctx = { document: doc, location: loc, window: { addEventListener() {} }, console };
  vm.createContext(ctx);

  const src = ['data/atlas.js', 'data/metrics.js', 'data/industries.js', 'industry/app.js']
    .map(f => fs.readFileSync(ROOT + f, 'utf8')).join('\n');
  vm.runInContext(src, ctx);
  const html = els['#profile'].innerHTML;
  const tabs = els['#tabs'].innerHTML;
  return { html, tabs, doc, prof: data.INDUSTRY_MAP[hash.replace('#', '')] };
}

function assertProfile(hash, issues) {
  const { html, tabs, doc, prof } = runOne(hash);
  info('渲染 ' + hash + '  →  ' + prof.name);

  const tabOnRe = new RegExp('class="tab on" data-key="' + hash.replace('#', '') + '"');
  if (!tabOnRe.test(tabs)) issues.push(hash + ' tab 未激活');

  if (!html.includes('<h2>' + prof.name + '</h2>')) issues.push(hash + ' h2 标题不匹配');
  if (!html.includes(prof.sub)) issues.push(hash + ' 副标题缺失: ' + prof.sub);

  // 四步标题都存在
  prof.phases.forEach((ph, i) => {
    if (!html.includes(ph.title)) issues.push(hash + ' 第 ' + (i + 1) + ' 步标题缺失: ' + ph.title);
  });

  // 专属系统 chip 里应含该系统 abbr
  prof.extras.forEach(e => {
    const s = loadData().ATLAS.systemMap[e.id];
    if (!s) return;
    if (!html.includes('<b>' + s.abbr + '</b>')) issues.push(hash + ' 专属系统 chip 缺失: ' + s.abbr);
  });

  // 验收指标目标值
  Object.values(prof.targets).forEach(t => {
    if (!html.includes(t)) issues.push(hash + ' 目标值缺失: ' + t);
  });

  // 硬约束：至少一条
  if (!prof.constraints.every(c => html.includes(c.slice(0, 12)))) {
    issues.push(hash + ' 硬约束渲染不全');
  }

  // 集团提示条（四条行业都应有）
  if (!html.includes('集团型企业先加第 0 步')) issues.push(hash + ' 集团提示条缺失');
  if (!html.includes('MDM / BI / iPaaS')) issues.push(hash + ' 集团提示条缺 MDM / BI / iPaaS');

  // 页面标题
  if (!doc.title.includes(prof.name)) issues.push(hash + ' 页面标题未包含行业名');
}

function main() {
  hdr('industry-render · 行业版 app.js 深链渲染');
  const issues = [];
  ['#pharma', '#electronics', '#steel', '#auto'].forEach(h => assertProfile(h, issues));
  hdr('汇总');
  (issues.length ? fail : ok)('industry-render：4 个深链，问题 ' + issues.length);
  issues.forEach(fail);
  process.exit(issues.length ? 1 : 0);
}
main();
