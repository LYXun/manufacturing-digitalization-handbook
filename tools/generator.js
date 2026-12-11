/* ============================================================
 * tools/generator.js — 建设清单生成器
 * 数据源：../data/atlas.js(ATLAS)、../data/metrics.js(METRIC_MAP)、
 *         ../data/pains.js(PAINS / SCALES / FOUNDATIONS / PROCESS_INDUSTRIES)
 * 规则：痛点匹配 > 路线必备 > 行业适配 > 数据基础修正 > 成熟度修正
 * 无任何网络请求，结果只存在于当前页面。
 * ============================================================ */

(function () {
  'use strict';

  var VERSION = 'V1.5';
  var MAX_PAINS = 3;
  var ATLAS_URL = '../factory-software-atlas/index.html#/atlas';

  var state = {
    scale: 'grow',
    industry: 'discrete',
    foundation: 'partial',
    pains: [],
    existing: [],
  };

  /* ---------------- 工具 ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function icon(name) { return '<svg viewBox="0 0 24 24" class="ic"><use href="#i-' + name + '"/></svg>'; }
  function find(list, key, prop) {
    return list.find(function (x) { return x[prop || 'key'] === key; });
  }
  function industryName(key) {
    var i = find(ATLAS.industries, key);
    return i ? i.name : key;
  }
  function catName(key) {
    var c = find(ATLAS.categories, key);
    return c ? c.name : key;
  }

  /* ---------------- 输入区渲染 ---------------- */
  function optionHTML(key, label, desc, on) {
    return '<button type="button" class="opt' + (on ? ' on' : '') + '" data-key="' + key + '">' +
      esc(label) + (desc ? '<span class="opt-desc">' + esc(desc) + '</span>' : '') +
      '</button>';
  }

  function bindOpts(container, onSelect) {
    container.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-key]');
      if (btn) onSelect(btn.getAttribute('data-key'));
    });
  }

  function renderScales() {
    $('#scaleOpts').innerHTML = SCALES.map(function (s) {
      return optionHTML(s.key, s.name, '', state.scale === s.key);
    }).join('');
  }

  function renderIndustries() {
    $('#industryOpts').innerHTML = ATLAS.industries.map(function (i) {
      return optionHTML(i.key, i.name, '', state.industry === i.key);
    }).join('');
  }

  function renderFoundations() {
    $('#foundationOpts').innerHTML = FOUNDATIONS.map(function (f) {
      return optionHTML(f.key, f.name, f.desc, state.foundation === f.key);
    }).join('');
  }

  function renderPains() {
    $('#painOpts').innerHTML = PAINS.map(function (p) {
      var idx = state.pains.indexOf(p.id);
      return '<button type="button" class="pain' + (idx > -1 ? ' on' : '') + '" data-key="' + p.id + '">' +
        '<span class="rank">' + (idx > -1 ? 'P' + (idx + 1) : '') + '</span>' +
        '<strong>' + esc(p.name) + '</strong>' +
        '<span>' + esc(p.desc) + '</span>' +
        '</button>';
    }).join('');
  }

  function renderExisting() {
    $('#existingOpts').innerHTML = EXISTING_OPTIONS.map(function (id) {
      var s = ATLAS.systemMap[id];
      if (!s) return '';
      var on = state.existing.indexOf(id) > -1;
      return optionHTML(id, s.abbr + ' · ' + s.name, '', on);
    }).join('');
  }

  function renderAll() {
    renderScales();
    renderIndustries();
    renderFoundations();
    renderPains();
    renderExisting();
  }

  /* ---------------- 规则计算 ---------------- */
  var BADGE_W = {
    '基础必备': 2, '核心系统': 2, '效能提升': 0,
    '进阶': -1, '前沿探索': -3, '行业必备': 1,
  };

  function pickPathKey() {
    if (state.scale === 'group') return 'group';
    if (PROCESS_INDUSTRIES.indexOf(state.industry) > -1) return 'process';
    return find(SCALES, state.scale).pathKey;
  }

  function industryProfile() {
    return (typeof INDUSTRY_MAP !== 'undefined' && INDUSTRY_MAP[state.industry]) || null;
  }

  /* 行业版优先：合规与工艺约束先于规模差异；集团型再加一步集团统一 */
  function resolvePath() {
    var prof = industryProfile();
    if (!prof) return find(ATLAS.paths, pickPathKey());
    var base = find(ATLAS.paths, state.scale === 'group' ? 'group' : 'process');

    if (state.scale === 'group') {
      var g = (typeof GROUP_FIRST_PHASE !== 'undefined') ? GROUP_FIRST_PHASE : null;
      var phases = [];
      if (g) {
        phases.push({
          stage: g.stage, title: g.title, invest: g.invest,
          systems: g.systems.slice(), why: g.why, planAnchor: g.planAnchor, groupPhase: true,
        });
      }
      prof.phases.forEach(function (ph, i) {
        phases.push({
          stage: '第 ' + (i + (g ? 2 : 1)) + ' 步',
          title: ph.title, invest: ph.invest,
          systems: ph.systems.slice(), why: ph.why,
          planAnchor: '#ph' + (i + 1),
        });
      });
      return {
        key: 'group',
        name: '集团 · ' + prof.name,
        sub: '多基地 · ' + prof.sub,
        principle: '先统一集团语言，再让各基地按行业工艺落地：' + prof.principle,
        phases: phases,
        avoid: prof.avoid.concat(['各基地各写一套行业模板，集团永远无法对标']),
        isIndustry: true,
        isGroupIndustry: true,
        profile: prof,
      };
    }

    return {
      key: base.key,
      name: prof.name + '行业版',
      sub: prof.sub,
      principle: prof.principle,
      phases: prof.phases,
      avoid: prof.avoid,
      isIndustry: true,
      profile: prof,
    };
  }

  function phaseIndexOf(path, id) {
    var idx = path.phases.findIndex(function (ph) { return ph.systems.indexOf(id) > -1; });
    if (idx > -1) return idx;
    var s = ATLAS.systemMap[id];
    var fallback = { rd: 0, erp: 0, mom: 1, log: 1, ot: 1, data: 2, ind: 1 };
    return s && fallback[s.cat] != null ? fallback[s.cat] : 1;
  }

  function compute() {
    var path = resolvePath();
    var foundation = find(FOUNDATIONS, state.foundation);
    var bucket = {}; // id -> { score, reasons:[], pains:[], hasPain:false, industry:false }
    var pathIds = {};
    path.phases.forEach(function (ph) {
      ph.systems.forEach(function (sid) { pathIds[sid] = true; });
    });

    function add(id, pts, reason, painName, src) {
      if (!ATLAS.systemMap[id]) return;
      if (!bucket[id]) bucket[id] = { score: 0, reasons: [], pains: [], hasPain: false, industry: false };
      bucket[id].score += pts;
      if (src === 'industry') bucket[id].industry = true;
      if (reason && bucket[id].reasons.indexOf(reason) < 0) bucket[id].reasons.push(reason);
      if (painName) {
        bucket[id].hasPain = true;
        if (bucket[id].pains.indexOf(painName) < 0) bucket[id].pains.push(painName);
      }
    }

    // 1) 痛点匹配（权重最高）
    state.pains.forEach(function (pid, order) {
      var pain = find(PAINS, pid, 'id');
      var factor = order === 0 ? 3 : order === 1 ? 2 : 1.5; // 首选痛点权重最高
      pain.systems.forEach(function (s) {
        add(s.id, s.w * factor, s.why, pain.name);
      });
    });

    // 2) 路线必备：保证清单有地基，不只盯着痛点
    path.phases.forEach(function (ph, idx) {
      ph.systems.forEach(function (id) {
        add(id, 2, '属于「' + path.name + '」路线的' + ph.stage + '基础动作', null);
      });
    });

    // 2.5) 行业专属系统：合规与工艺必需项，权重高于普通路线项
    if (path.isIndustry) {
      path.profile.extras.forEach(function (e) {
        add(e.id, e.w * 2, e.why, null, 'industry');
      });
    }

    // 3) 行业适配 + 4) 成熟度 + 5) 数据基础修正
    Object.keys(bucket).forEach(function (id) {
      var s = ATLAS.systemMap[id];
      if (s.inds.indexOf(state.industry) < 0) {
        bucket[id].score -= (s.cat === 'ind' ? 6 : 2);
        // 行业不匹配的现场自动化系统，若不是该路线的必备项，直接排除（如医药场景的机床联网）
        if (s.cat === 'ot' && !pathIds[id]) bucket[id].score -= 6;
      }
      bucket[id].score += (BADGE_W[s.badge] || 0);
      if (foundation.boost[id]) {
        bucket[id].score += foundation.boost[id];
        bucket[id].reasons.push('数据基础「' + foundation.name + '」下应优先安排');
      }
      if (foundation.damp[id]) bucket[id].score -= foundation.damp[id];
    });

    // 6) 排序与优先级
    var list = Object.keys(bucket).map(function (id) {
      var s = ATLAS.systemMap[id];
      return {
        id: id,
        abbr: s.abbr,
        name: s.name,
        cat: s.cat,
        oneLine: s.oneLine,
        score: Math.round(bucket[id].score * 10) / 10,
        reasons: bucket[id].reasons,
        pains: bucket[id].pains,
        source: bucket[id].pains.length ? 'pain' : (bucket[id].industry ? 'industry' : 'route'),
        phaseIdx: phaseIndexOf(path, id),
        isExisting: state.existing.indexOf(id) > -1,
      };
    }).filter(function (x) { return x.score > 0; });

    list.sort(function (a, b) { return b.score - a.score; });

    var recommended = list.filter(function (x) { return !x.isExisting; }).slice(0, 9);
    recommended.forEach(function (x, i) {
      x.priority = i < 3 ? 'P0' : i < 6 ? 'P1' : 'P2';
    });
    var reuse = list.filter(function (x) { return x.isExisting; }).slice(0, 5);

    // 7) 指标与风险
    var metricCodes = [];
    var risks = [];
    state.pains.forEach(function (pid) {
      var pain = find(PAINS, pid, 'id');
      pain.metrics.forEach(function (c) { if (metricCodes.indexOf(c) < 0) metricCodes.push(c); });
      if (risks.length < 2) risks.push(pain.risk);
    });
    if (state.foundation === 'weak' && metricCodes.indexOf('MDM') < 0) metricCodes.unshift('MDM');
    if (path.isIndustry) {
      path.profile.metrics.forEach(function (c) { if (metricCodes.indexOf(c) < 0) metricCodes.push(c); });
    }
    if (!metricCodes.length) metricCodes = ['OTD', 'INV'];
    if (path.avoid && path.avoid.length) risks.push(path.avoid[0]);

    var targets = (path.isIndustry && path.profile.targets) || {};
    var metrics = metricCodes.slice(0, 5).map(function (c) {
      var m = METRIC_MAP[c];
      if (!m) return null;
      if (!targets[c]) return m;
      var copy = {};
      Object.keys(m).forEach(function (k) { copy[k] = m[k]; });
      copy.target = targets[c];
      return copy;
    }).filter(Boolean);

    return {
      path: path,
      foundation: foundation,
      recommended: recommended,
      reuse: reuse,
      metrics: metrics,
      risks: risks.slice(0, 3),
    };
  }

  /* ---------------- 结果渲染 ---------------- */
  function summaryChips() {
    var chips = [
      find(SCALES, state.scale).name,
      industryName(state.industry),
      '数据基础：' + find(FOUNDATIONS, state.foundation).name,
    ];
    state.pains.forEach(function (pid) {
      chips.push('痛点：' + find(PAINS, pid, 'id').name);
    });
    return chips.map(function (c) { return '<span class="chip">' + esc(c) + '</span>'; }).join('');
  }

  /* 左栏：按影响度排序（回答“有多痛”） */
  function srcTag(r) {
    if (r.source === 'pain') return '<span class="src-tag src-pain">痛点驱动</span>';
    if (r.source === 'industry') return '<span class="src-tag src-ind">行业必需</span>';
    return '<span class="src-tag src-route">路线必备</span>';
  }

  function impactColumn(recs, path) {
    var rank = ['一', '二', '三', '四', '五', '六', '七', '八', '九'];
    return '<ol class="rank-list">' + recs.map(function (r, i) {
      var phase = path.phases[r.phaseIdx] || path.phases[0];
      return '<li class="rank-item">' +
        '<span class="rank-no">' + (rank[i] || (i + 1)) + '</span>' +
        '<div class="rank-main">' +
          '<div class="rank-title">' +
            '<span class="p-tag ' + r.priority.toLowerCase() + '">' + r.priority + '</span>' +
            '<a class="sys-link" href="' + ATLAS_URL + '"><span class="abbr">' + esc(r.abbr) + '</span>' + esc(r.name) + '</a>' +
          '</div>' +
          '<p class="rank-meta">' + srcTag(r) +
            esc(catName(r.cat)) + ' · ' + esc(phase.stage) +
          '</p>' +
          '<p class="rank-why">' + esc(r.reasons[0] || r.oneLine) + '</p>' +
        '</div>' +
        '</li>';
    }).join('') + '</ol>';
  }

  /* 右栏：按阶段分组（回答“什么时候做”） */
  function phaseBlock(recs, path) {
    return path.phases.map(function (ph, idx) {
      var inPhase = recs.filter(function (r) { return r.phaseIdx === idx; });
      var chips = inPhase.length
        ? '<div class="chips">' + inPhase.map(function (r) {
            return '<span class="chip"><b class="chip-p ' + r.priority.toLowerCase() + '">' + r.priority + '</b>' +
              esc(r.abbr) + ' ' + esc(r.name) + '</span>';
          }).join('') + '</div>'
        : '<p class="phase-empty">本阶段以流程与数据基础工作为主，无新增系统建议。</p>';
      var anchor = ph.planAnchor || ('#ph' + (idx + 1));
      var planNo = anchor.indexOf('#ph') === 0 ? parseInt(anchor.slice(3), 10) : (idx + 1);
      return '<div class="phase">' +
        '<div class="phase-name"><em>' + esc(ph.stage) + '</em>' + esc(ph.title) + '</div>' +
        '<div class="phase-body"><p>' + esc(ph.why) + '</p>' + chips +
          '<a class="phase-link" href="../implementation-plan/index.html' + anchor + '">' +
            (ph.groupPhase ? '集团阶段任务与 RACI →' : '阶段 ' + planNo + ' 按周任务与 RACI →') +
          '</a>' +
        '</div>' +
        '</div>';
    }).join('');
  }

  function metricTable(metrics) {
    return '<div class="table-wrap"><table>' +
      '<thead><tr><th>指标</th><th>口径 / 公式</th><th>参考目标</th><th>数据源</th><th>责任人</th></tr></thead><tbody>' +
      metrics.map(function (m) {
        return '<tr><td><strong>' + esc(m.name) + '</strong> <span class="stage-cell">' + esc(m.code) + '</span></td>' +
          '<td>' + esc(m.formula) + '</td><td class="stage-cell">' + esc(m.target) + '</td>' +
          '<td class="stage-cell">' + esc(m.source) + '</td><td>' + esc(m.owner) + '</td></tr>';
      }).join('') +
      '</tbody></table></div>';
  }

  function renderResult(r) {
    var now = new Date();
    var stamp = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-' + String(now.getDate()).padStart(2, '0');

    var reuseBlock = r.reuse.length
      ? '<div class="r-sec"><h3>已具备系统的处置<em>REUSE</em></h3>' +
        '<div class="callout note">' + icon('check') + '<div>你已具备 ' +
        r.reuse.map(function (x) { return '<strong>' + esc(x.abbr) + '</strong>'; }).join('、') +
        '。建议优先做<strong>接口打通与口径统一</strong>，而不是推倒重建；只有在主数据无法治理、供应商停止支持时才考虑替换。</div></div></div>'
      : '';

    var html =
      '<div class="result-head">' +
        '<div><h2>你的建设清单</h2>' +
        '<p class="sub">' + esc(industryName(state.industry)) + ' · ' + esc(find(SCALES, state.scale).name) +
        ' · 生成于 ' + stamp + ' · 规则 ' + VERSION + '</p></div>' +
        '<div class="actions">' +
          '<button class="btn btn-dark" id="printResult" type="button">' + icon('print') + '打印 / 导出 PDF</button>' +
          '<button class="btn" id="editInput" type="button">' + icon('refresh') + '调整条件</button>' +
        '</div>' +
      '</div>' +

      '<div class="summary">' +
        '<div><h3>建议路线：' + esc(r.path.name) + '</h3>' +
        '<p class="path-sub">' + esc(r.path.sub) + '</p>' +
        '<p class="principle">' + esc(r.path.principle) + '</p>' +
        (r.path.isIndustry
          ? '<a class="phase-link" href="../industry/index.html#' + esc(r.path.profile.key) + '">查看行业版完整路线：硬约束 / 专属系统 / 行业任务 →</a>'
          : '') +
        '</div>' +
        '<div class="summary-side"><p class="lbl">INPUT / 你的输入</p>' +
        '<div class="chips">' + summaryChips() + '</div>' +
        '<div class="callout warn" style="margin-bottom:0">' + icon('alert') + '<div>' + esc(r.foundation.note) + '</div></div>' +
        '</div>' +
      '</div>' +

      '<div class="r-sec"><h3>建设清单：两种读法<em>IMPACT × PHASE</em></h3>' +
        '<p class="sec-note">同一份清单，两种排法。<strong>左边按“有多痛”排</strong>，适合向管理层要资源；<strong>右边按“什么时候做”排</strong>，适合排开工顺序。两者不一致时<strong>以阶段为准</strong>：基础没就绪时硬上，返工成本更高。右栏的任务链接指向《实施方案》的中型离散模板，其他形态可按同样方法改写。</p>' +
        '<div class="dual">' +
          '<div class="dual-col"><div class="dual-head"><strong>按影响度</strong><em>IMPACT</em></div>' +
            '<div class="dual-body">' + impactColumn(r.recommended, r.path) + '</div></div>' +
          '<div class="dual-col"><div class="dual-head"><strong>按阶段</strong><em>PHASE</em></div>' +
            '<div class="dual-body">' + phaseBlock(r.recommended, r.path) + '</div></div>' +
        '</div></div>' +

      '<div class="r-sec"><h3>用这些指标验收<em>METRICS</em></h3>' +
        metricTable(r.metrics) + '</div>' +

      reuseBlock +

      '<div class="r-sec"><h3>最可能踩的坑<em>RISKS</em></h3>' +
        '<div class="risk-list">' + r.risks.map(function (t) {
          return '<div class="risk-item">' + icon('alert') + '<span>' + esc(t) + '</span></div>';
        }).join('') + '</div></div>' +

      '<div class="result-foot">' +
        '排序规则：痛点匹配（首选痛点权重最高）＞ 路线必备 ＞ 行业适配 ＞ 数据基础修正 ＞ 成熟度修正。' +
        'P0/P1/P2 表示<strong>影响度</strong>（该不该重视），与“建议阶段”（什么时候能开工）是两个维度；' +
        '来源为“路线”的条目是为了补齐地基，不代表对应你的痛点。<br>' +
        '本清单由通用规则生成，不构成商业选型建议。系统边界见<a href="' + ATLAS_URL + '">系统图谱</a>，' +
        '门禁与切换方法见<a href="../implementation-plan/index.html">实施方案</a>。' +
      '</div>';

    var box = $('#result');
    box.innerHTML = html;
    box.hidden = false;

    $('#printResult').addEventListener('click', function () { window.print(); });
    $('#editInput').addEventListener('click', function () {
      $('#inputPanel').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }

  /* ---------------- 事件 ---------------- */
  function init() {
    renderAll();

    bindOpts($('#scaleOpts'), function (key) { state.scale = key; renderScales(); });
    bindOpts($('#industryOpts'), function (key) { state.industry = key; renderIndustries(); });
    bindOpts($('#foundationOpts'), function (key) { state.foundation = key; renderFoundations(); });
    bindOpts($('#existingOpts'), function (key) {
      var i = state.existing.indexOf(key);
      if (i > -1) state.existing.splice(i, 1); else state.existing.push(key);
      renderExisting();
    });

    $('#painOpts').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-key]');
      if (!btn) return;
      var key = btn.getAttribute('data-key');
      var i = state.pains.indexOf(key);
      if (i > -1) {
        state.pains.splice(i, 1);
        $('#painMsg').hidden = true;
      } else if (state.pains.length >= MAX_PAINS) {
        $('#painMsg').hidden = false;
        return;
      } else {
        state.pains.push(key);
        $('#painMsg').hidden = true;
      }
      renderPains();
    });

    $('#generateBtn').addEventListener('click', function () {
      if (!state.pains.length) {
        $('#painMsg').textContent = '请至少选择 1 个痛点，否则无法给出有重点的清单。';
        $('#painMsg').hidden = false;
        $('#painOpts').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      renderResult(compute());
      $('#result').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    $('#resetBtn').addEventListener('click', function () {
      state = { scale: 'grow', industry: 'discrete', foundation: 'partial', pains: [], existing: [] };
      $('#painMsg').hidden = true;
      $('#result').hidden = true;
      $('#result').innerHTML = '';
      renderAll();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
