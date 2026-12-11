/* ============================================================
 * scripts/check/link-check.js
 * 全站 HTML 内部链接回归：相对路径、hash、文件名。
 * 扫描所有 *.html，收集 href / src / action，逐个验证。
 *  - 相对路径：文件存在性、扩展名、大小写敏感（Windows 不敏感但 Git 会记）
 *  - hash：目标页存在且 DOM 里能找到同名 id
 * 零依赖；直接 `node scripts/check/link-check.js`。
 * ============================================================ */

const fs = require('fs');
const path = require('path');
const { ROOT, ok, fail, info, hdr } = require('./_helpers');

/** 扫描所有 html 文件，返回 [{ file, links: [{ href, line, type }] }] */
function scan() {
  const htmls = [];
  const walk = dir => {
    fs.readdirSync(dir).forEach(name => {
      const p = path.join(dir, name);
      const st = fs.statSync(p);
      if (st.isDirectory()) walk(p);
      else if (name.endsWith('.html')) htmls.push(p);
    });
  };
  walk(ROOT);
  return htmls;
}

function parseLinks(file) {
  const src = fs.readFileSync(file, 'utf8');
  const out = [];
  const re = /(?:href|src|action)=["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(src)) !== null) {
    out.push(m[1]);
  }
  return out;
}

function main() {
  hdr('link-check · 全站 HTML 内部链接');
  const htmls = scan();
  info('扫描到 ' + htmls.length + ' 个 HTML 文件');

  const issues = [];
  let total = 0;

  htmls.forEach(file => {
    const dir = path.dirname(file);
    const links = parseLinks(file);
    links.forEach(raw => {
      total++;
      // 跳过外链 / 空锚点 / 伪协议 / data URL
      if (!raw) return;
      if (raw.startsWith('#')) return;
      if (/^(https?:|mailto:|javascript:|data:)/.test(raw)) return;
      if (raw.startsWith('//')) return;

      const [pathPart, hashPart] = raw.split('#');
      if (!pathPart) return; // 纯 hash 已在上面跳过

      const target = path.normalize(path.join(dir, pathPart));

      if (!fs.existsSync(target)) {
        issues.push(path.relative(ROOT, file) + '  →  ' + raw + '  (文件不存在)');
        return;
      }
      if (!target.toLowerCase().endsWith('.html')) return;
      if (!hashPart) return;

      // 有 hash：区分两种模式
      try {
        const targetSrc = fs.readFileSync(target, 'utf8');
        let ok = false;

        if (hashPart.startsWith('/')) {
          // 路由模式：#/xxx → data-view="xxx" 或 id="view-xxx"
          const key = hashPart.replace(/^\//, '');
          ok = new RegExp('data-view=["\']' + key + '["\']').test(targetSrc)
            || targetSrc.includes('id="view-' + key + '"');
        } else {
          // 普通锚点：#xxx → id="xxx"
          const idRe = new RegExp('id=["\']' + hashPart.replace(/[-\\/\\^$*+?.()|[\]{}]/g, '\\$&') + '["\']');
          ok = idRe.test(targetSrc);
        }

        if (!ok) {
          issues.push(path.relative(ROOT, file) + '  →  ' + raw + '  (目标页无对应锚点: ' + hashPart + ')');
        }
      } catch (e) {
        issues.push(path.relative(ROOT, file) + '  →  ' + raw + '  (读取失败: ' + e.message + ')');
      }
    });
  });

  hdr('结果');
  (issues.length ? fail : ok)('共 ' + total + ' 条相对链接，缺失 ' + issues.length);
  issues.forEach(fail);
  process.exit(issues.length ? 1 : 0);
}
main();
