/* ============================================================
 * industry/app.js — 行业版路线渲染
 * 数据源：../data/industries.js(INDUSTRY_PROFILES)、atlas.js(ATLAS)、metrics.js(METRIC_MAP)
 * 无网络请求；切换行业通过地址栏 hash 记录（#pharma / #electronics / #steel）。
 * ============================================================ */

(function () {
  'use strict';

  var ATLAS_URL = '../factory-software-atlas/index.html#/atlas';
  var DEFAULT_KEY = 'pharma';

  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function icon(name) { return '<svg viewBox="0 0 24 24" class="ic"><use href="#i-' + name + '"/></svg>'; }

  function currentKey() {
    var k = (location.hash || '').replace(/^#/, '');
    return INDUSTRY_MAP[k] ? k : DEFAULT_KEY;
  }

  /* ---------------- 行业切换 ---------------- */
  function renderTabs(active) {
    $('#tabs').innerHTML = INDUSTRY_PROFILES.map(function (p) {
      return '<button type="button" class="tab' + (p.key === active ? ' on' : '') + '" data-key="' + p.key + '" role="tab" aria-selected="' + (p.key === active) + '">' +
        '<em>' + esc(p.en) + '</em><strong>' + esc(p.name) + '</strong>' +
        '</button>';
    }).join('');
  }

  /* ---------------- 系统芯片 ---------------- */
  function sysChip(id) {
    var s = ATLAS.systemMap[id];
    if (!s) return '';
    return '<a class="sys-chip" href="' + ATLAS_URL + '"><b>' + esc(s.abbr) + '</b>' + esc(s.name) + '</a>';
  }

  /* ---------------- 主体渲染 ---------------- */
  function renderProfile(p) {
    var phases = p.phases.map(function (ph) {
      return '<div class="rp">' +
        '<div class="rp-head"><span class="rp-stage">' + esc(ph.stage) + '</span><span class="rp-invest">投入 · ' + esc(ph.invest) + '</span></div>' +
        '<div class="rp-body"><h4>' + esc(ph.title) + '</h4><p>' + esc(ph.why) + '</p>' +
          '<div class="sys-chips">' + ph.systems.map(sysChip).join('') + '</div></div>' +
        '</div>';
    }).join('');

    var extras = p.extras.map(function (e) {
      var s = ATLAS.systemMap[e.id];
      if (!s) return '';
      return '<div class="row"><div><b>' + esc(s.abbr) + '</b>' + esc(s.name) + '</div><span>' + esc(e.why) + '</span></div>';
    }).join('');

    var metrics = p.metrics.map(function (code) {
      var m = METRIC_MAP[code];
      if (!m) return '';
      var target = (p.targets && p.targets[code]) || m.target;
      return '<div class="metric-row"><strong>' + esc(m.name) + '</strong>' +
        '<span class="mt">' + esc(target) + '</span>' +
        '<span class="mf">' + esc(m.formula) + ' · 数据源：' + esc(m.source) + ' · 责任：' + esc(m.owner) + '</span></div>';
    }).join('');

    var risks = p.avoid.map(function (t) {
      return '<div class="risk">' + icon('alert') + '<span>' + esc(t) + '</span></div>';
    }).join('');

    var tasks = p.tasks.map(function (t) {
      var m = t.match(/^(W[\d–\-W]+)\s·\s(.+)$/);
      var w = m ? m[1] : '';
      var txt = m ? m[2] : t;
      return '<li><i>' + esc(w) + '</i><span>' + esc(txt) + '</span></li>';
    }).join('');

    var groupNote = (typeof GROUP_FIRST_PHASE !== 'undefined' && GROUP_FIRST_PHASE)
      ? '<div class="gnote">' + icon('layers') + '<div><b>集团型企业先加第 0 步：' + esc(GROUP_FIRST_PHASE.title) + '</b>' +
        '<span>系统：' + GROUP_FIRST_PHASE.systems.map(function (id) { var s = ATLAS.systemMap[id]; return s ? s.abbr : id; }).join(' / ') + '。' +
        esc(p.groupNote || '') + '</span></div></div>'
      : '';

    $('#profile').innerHTML =
      '<div class="intro">' +
        '<div class="intro-main">' +
          '<span class="intro-en">' + esc(p.en) + '</span>' +
          '<h2>' + esc(p.name) + '</h2>' +
          '<p class="intro-sub">' + esc(p.sub) + '</p>' +
          '<p class="intro-principle">' + esc(p.principle) + '</p>' +
        '</div>' +
        '<div class="intro-side">' +
          '<h3>' + icon('shield') + ' 行业硬约束</h3>' +
          '<ul class="cons">' + p.constraints.map(function (c) { return '<li>' + esc(c) + '</li>'; }).join('') + '</ul>' +
        '</div>' +
      '</div>' +

      groupNote +

      '<div class="sec-h"><h3>四步走法</h3><em>ROUTE</em></div>' +
      '<div class="route">' + phases + '</div>' +

      '<div class="sec-h"><h3>专属系统与验收指标</h3><em>SYSTEMS × METRICS</em></div>' +
      '<div class="grid2">' +
        '<div class="card"><div class="card-h">这个行业必须重点建设的系统</div><div class="card-b">' + extras + '</div></div>' +
        '<div class="card"><div class="card-h">用这些指标验收</div><div class="card-b">' + metrics + '</div></div>' +
      '</div>' +

      '<div class="sec-h"><h3>最容易踩的坑</h3><em>RISKS</em></div>' +
      risks +

      '<div class="sec-h"><h3>行业专属必做任务</h3><em>INDUSTRY TASKS</em></div>' +
      '<ul class="tasks">' + tasks + '</ul>';
  }

  function show(key) {
    var p = INDUSTRY_MAP[key] || INDUSTRY_MAP[DEFAULT_KEY];
    renderTabs(p.key);
    renderProfile(p);
    document.title = p.name + '行业版路线 · 制造业数字化手册';
  }

  /* ---------------- 事件 ---------------- */
  $('#tabs').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-key]');
    if (!btn) return;
    var key = btn.getAttribute('data-key');
    if (location.hash.slice(1) === key) { show(key); return; }
    location.hash = key;
  });

  window.addEventListener('hashchange', function () { show(currentKey()); });

  var printBtn = $('#printBtn');
  if (printBtn) printBtn.addEventListener('click', function () { window.print(); });

  show(currentKey());
})();
