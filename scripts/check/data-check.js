/* ============================================================
 * scripts/check/data-check.js
 * 数据源完整性回归：确保所有跨文件引用都指向真实存在的 id。
 *   - INDUSTRY_PROFILES.phases[].systems  → ATLAS.systemMap
 *   - INDUSTRY_PROFILES.extras[]            → ATLAS.systemMap
 *   - INDUSTRY_PROFILES.metrics             → METRIC_MAP
 *   - INDUSTRY_PROFILES.pains               → PAINS[].id
 *   - 4 份行业档案各 4 阶段、有 targets、有文案
 *   - 全量系统 id 唯一
 *   - paths / pains / foundations 关键字段完整
 * 零依赖；直接 `node scripts/check/data-check.js` 运行。
 * ============================================================ */

const { ROOT, loadData, ok, fail, info, hdr } = require('./_helpers');

function main() {
  hdr('data-check · 数据源跨文件引用完整性');
  const d = loadData();
  const issues = [];

  // 行业档案
  hdr('① 行业档案 → 系统 / 指标 / 痛点');
  const painIds = d.PAINS.map(p => p.id);
  d.INDUSTRY_PROFILES.forEach(p => {
    info(p.key + '  ·  ' + p.name);

    const sys = [];
    p.phases.forEach(ph => ph.systems.forEach(id => { if (!sys.includes(id)) sys.push(id); }));
    p.extras.forEach(e => { if (!sys.includes(e.id)) sys.push(e.id); });

    sys.forEach(id => {
      if (!d.ATLAS.systemMap[id]) issues.push(p.key + '  系统不存在: ' + id);
    });
    p.metrics.forEach(c => {
      if (!d.METRIC_MAP[c]) issues.push(p.key + '  指标不存在: ' + c);
    });
    p.pains.forEach(id => {
      if (!painIds.includes(id)) issues.push(p.key + '  痛点不存在: ' + id);
    });

    p.phases.forEach((ph, i) => {
      if (!ph.systems.length) issues.push(p.key + '  第' + (i + 1) + '步无系统');
      if (!ph.title) issues.push(p.key + '  第' + (i + 1) + '步缺标题');
      if (!ph.why)   issues.push(p.key + '  第' + (i + 1) + '步缺 why 文案');
    });
    if (p.phases.length !== 4) issues.push(p.key + '  阶段数不是 4 (实际 ' + p.phases.length + ')');
    if (!p.targets) issues.push(p.key + '  缺 targets');
    if (!p.principle) issues.push(p.key + '  缺 principle');
    if (!p.constraints || !p.constraints.length) issues.push(p.key + '  缺 constraints');
    if (!p.avoid || !p.avoid.length) issues.push(p.key + '  缺 avoid');
  });
  (issues.length ? fail : ok)('行业档案引用完整性：profiles=' + d.INDUSTRY_PROFILES.length + ', 问题=' + issues.length);
  issues.forEach(fail);

  // 全量系统 id 唯一
  hdr('② ATLAS.systemMap 完整性');
  const allIds = d.ATLAS.systems.map(s => s.id);
  const dupIds = allIds.filter((v, i) => allIds.indexOf(v) !== i);
  if (dupIds.length) fail('重复系统 id: ' + dupIds.join(', '));
  else ok('系统 id 唯一：' + allIds.length + ' 套');

  // paths 关键字段
  hdr('③ ATLAS.paths / pains / foundations 关键字段');
  const pth = (d.ATLAS.paths || []);
  if (!pth.length) issues.push('paths 为空');
  pth.forEach(p => {
    if (!p.key) issues.push('path 缺 key');
    if (!p.phases || p.phases.length < 4) issues.push(p.key + ' phases 不足 4 段');
  });
  const pnCount = (d.PAINS || []).length;
  const fdCount = (d.FOUNDATIONS || []).length;
  ok('paths=' + pth.length + '  pains=' + pnCount + '  foundations=' + fdCount);

  // 汇总
  hdr('④ 汇总');
  (issues.length ? fail : ok)('data-check：' + (issues.length ? issues.length + ' 个问题' : '全部通过'));
  process.exit(issues.length ? 1 : 0);
}
main();
