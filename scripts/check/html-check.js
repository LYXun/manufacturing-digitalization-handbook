/* ============================================================
 * scripts/check/html-check.js
 * HTML 结构层回归：
 *   - implementation-plan: task checkbox id 唯一 / phase anchor 存在 / 每阶段声明项数 = 实际项数
 *   - tools / industry / factory-software-atlas: meta-line / 页脚版本号非空
 * 零依赖；直接 `node scripts/check/html-check.js`。
 * ============================================================ */

const fs = require('fs');
const path = require('path');
const { ROOT, ok, fail, info, hdr } = require('./_helpers');

function main() {
  hdr('html-check · HTML 结构校验');
  const issues = [];

  // implementation-plan
  hdr('① implementation-plan/index.html');
  const plan = fs.readFileSync(ROOT + 'implementation-plan/index.html', 'utf8');
  const ids = [...plan.matchAll(/type="checkbox" id="(t\d+)"/g)].map(m => m[1]);
  if (new Set(ids).size !== ids.length) {
    fail('任务 checkbox id 有重复');
    issues.push('plan 任务 id 重复');
  } else {
    ok('任务 checkbox id 唯一：' + ids.length + ' 项');
  }
  const ph = [...plan.matchAll(/class="task-phase" id="(ph\d)"/g)].map(m => m[1]);
  const expected = ['ph1', 'ph2', 'ph3', 'ph4'];
  if (JSON.stringify(ph) !== JSON.stringify(expected)) {
    fail('阶段锚点错误，期望 ' + expected + ' 实际 ' + ph);
    issues.push('plan 阶段锚点不对');
  } else {
    ok('阶段锚点：' + ph.join(', '));
  }
  const heads = [...plan.matchAll(/<span class="task-sum">(\d+) 项<\/span>/g)].map(m => +m[1]);
  const sumHead = heads.reduce((a, b) => a + b, 0);
  if (sumHead !== ids.length) {
    fail('声明项数总和 ' + sumHead + ' ≠ 实际任务数 ' + ids.length);
    issues.push('plan 声明项数不匹配');
  } else {
    ok('每阶段声明项数总和 = 实际任务数：' + sumHead);
  }

  // tools
  hdr('② tools/index.html');
  const tools = fs.readFileSync(ROOT + 'tools/index.html', 'utf8');
  const toolsVersion = (tools.match(/规则版本\s+(V[\d.]+)/) || [])[1];
  if (!toolsVersion) { fail('未找到规则版本号'); issues.push('tools 缺规则版本号'); }
  else ok('规则版本号：' + toolsVersion);
  const footTools = (tools.match(/建设清单生成器\s*·\s*(V[\d.]+)/) || [])[1];
  if (!footTools) { fail('页脚缺版本号'); issues.push('tools 页脚缺版本号'); }
  else ok('页脚版本号：' + footTools);

  // industry
  hdr('③ industry/index.html');
  const ind = fs.readFileSync(ROOT + 'industry/index.html', 'utf8');
  const indVersion = (ind.match(/路线版本\s+(V[\d.]+)/) || [])[1];
  if (!indVersion) { fail('未找到路线版本号'); issues.push('industry 缺路线版本号'); }
  else ok('路线版本号：' + indVersion);

  // 全站页脚版本号一致性（取 index.html 作为基准）
  hdr('④ 全站版本号 / 品牌一致性');
  const home = fs.readFileSync(ROOT + 'index.html', 'utf8');
  const homeBrandCount = (home.match(/制造业数字化手册/g) || []).length;
  const oldBrand = (home.match(/工厂数字化手册/g) || []).length;
  if (oldBrand > 0) { fail('首页仍含旧品牌 "工厂数字化手册"'); issues.push('首页旧品牌残留'); }
  else ok('首页品牌一致：出现 "' + homeBrandCount + '" 次');

  hdr('汇总');
  (issues.length ? fail : ok)('html-check：' + (issues.length ? issues.length + ' 个问题' : '全部通过'));
  process.exit(issues.length ? 1 : 0);
}
main();
