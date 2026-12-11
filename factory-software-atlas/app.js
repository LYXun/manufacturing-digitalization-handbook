/* ============================================================
 * app.js — 视图渲染 / 路由 / 交互状态
 * 依赖：mock.js(DB) → api.js(API)
 * 结构：state（状态）→ render*（视图）→ 事件绑定
 * ============================================================ */

(function () {
  'use strict';

  /* ---------------- 工具 ---------------- */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function icon(name) { return '<svg viewBox="0 0 24 24" class="ic"><use href="#i-' + name + '"/></svg>'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function debounce(fn, wait) {
    var t;
    return function () {
      var args = arguments, ctx = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(ctx, args); }, wait);
    };
  }

  var ROUTES = {
    overview: '全景地图',
    atlas: '系统图谱',
    flow: '数据链路',
    select: '选型路线',
    glossary: '术语速查',
    assess: '成熟度自评',
  };

  var BADGE_CLASS = {
    '基础必备': 'badge-base',
    '核心系统': 'badge-core',
    '效能提升': 'badge-adv',
    '进阶': 'badge-adv',
    '前沿探索': 'badge-adv',
    '行业必备': 'badge-base',
  };

  var LAYER_SHORT = { L4: 'BUSINESS', L3: 'MOM', L2: 'SCADA', L1: 'CONTROL', L0: 'DEVICE' };

  function catName(key) {
    var c = DB.categories.find(function (x) { return x.key === key; });
    return c ? c.name : key;
  }
  function catIcon(key) {
    var c = DB.categories.find(function (x) { return x.key === key; });
    return c ? c.icon : 'grid';
  }
  function industryName(key) {
    var i = DB.industries.find(function (x) { return x.key === key; });
    return i ? i.name : key;
  }
  function deployName(key) {
    var d = DB.deploys.find(function (x) { return x.key === key; });
    return d ? d.name : key;
  }

  /* ---------------- 状态 ---------------- */
  function readStore(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function writeStore(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch (e) { /* 忽略隐私模式写入失败 */ }
  }

  var state = {
    route: 'overview',
    atlas: { q: '', cat: 'all', industry: 'all', deploy: 'all', layer: 'all', favOnly: false },
    fav: (function () {
      var stored = readStore('fsa:fav', []);
      return Array.isArray(stored) ? stored : [];
    })(),
    drawerId: null,
    flowIndex: 0,
    pathKey: 'small',
    glossary: { q: '', tag: 'all' },
    answers: (function () {
      var stored = readStore('fsa:answers', {});
      return (stored && typeof stored === 'object') ? stored : {};
    })(),
  };

  var atlasSeq = 0;
  var glossSeq = 0;
  var assessSeq = 0;

  /* ---------------- 通用 UI ---------------- */
  var toastTimer;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('on'); }, 1800);
  }

  function isFav(id) { return state.fav.indexOf(id) > -1; }

  function syncFavUI() {
    $$('[data-fav-count]').forEach(function (el) { el.textContent = state.fav.length + ' 个收藏'; });
    $$('.sys-fav').forEach(function (btn) {
      var on = isFav(btn.getAttribute('data-fav'));
      btn.classList.toggle('on', on);
      btn.setAttribute('aria-label', on ? '取消收藏' : '收藏');
    });
  }

  function toggleFav(id) {
    var idx = state.fav.indexOf(id);
    if (idx > -1) { state.fav.splice(idx, 1); toast('已取消收藏'); }
    else { state.fav.push(id); toast('已加入收藏'); }
    writeStore('fsa:fav', state.fav);
    syncFavUI();
    if (state.atlas.favOnly) renderAtlas();
  }

  /* ---------------- 路由 ---------------- */
  function parseRoute() {
    var h = (location.hash || '').replace(/^#\/?/, '');
    return ROUTES[h] ? h : 'overview';
  }

  function setRoute(route) {
    state.route = route;
    document.body.setAttribute('data-page', route);
    $$('.view').forEach(function (v) {
      v.classList.toggle('is-active', v.getAttribute('data-view') === route);
    });
    $$('.nav-item').forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('data-nav') === route);
    });
    $('#crumbCurrent').textContent = ROUTES[route];
    document.title = ROUTES[route] + ' · 工厂软件图谱';
    closeSidebar();
    window.scrollTo(0, 0);
    if (route === 'atlas') {
      renderLayerChip();
      renderAtlas();
    }
    if (route === 'glossary') renderGlossary();
    if (route === 'assess') syncAssessUI();
  }

  function go(route) {
    if (location.hash === '#/' + route) {
      setRoute(route);
    } else {
      location.hash = '#/' + route;
    }
  }

  window.addEventListener('hashchange', function () { setRoute(parseRoute()); });

  /* ---------------- 01 全景 ---------------- */
  function renderOverview() {
    var stats = [
      { n: String(DB.categories.length), l: '软件大类' },
      { n: String(DB.systems.length), l: '具体系统' },
      { n: '5', l: '架构层级 L0–L4' },
      { n: String(DB.glossary.length), l: '关键术语' },
    ];
    $('#heroStats').innerHTML = stats.map(function (s) {
      return '<div class="hero-stat"><b>' + esc(s.n) + '</b><span>' + esc(s.l) + '</span></div>';
    }).join('');

    $('#layerStack').innerHTML = DB.layers.map(function (l) {
      var count = l.systems.filter(function (id) { return DB.systemMap[id]; }).length;
      var countText = count > 0 ? count + ' 套系统' : '无独立软件';
      return (
        '<button class="layer-row" data-layer="' + l.code + '">' +
          '<div class="layer-code">' + l.code + '<small>' + esc(LAYER_SHORT[l.code] || '') + '</small></div>' +
          '<div class="layer-main">' +
            '<strong>' + esc(l.name) + '</strong>' +
            '<span class="en">' + esc(l.en) + '</span>' +
            '<p>' + esc(l.desc) + '</p>' +
          '</div>' +
          '<div class="layer-meta">' +
            '<span class="layer-count">' + countText + '</span>' +
            '<span class="layer-role">' + esc(l.role) + '</span>' +
          '</div>' +
        '</button>'
      );
    }).join('');

    $$('.layer-row').forEach(function (row) {
      row.addEventListener('click', function () {
        state.atlas.layer = row.getAttribute('data-layer');
        go('atlas');
      });
    });
  }

  /* ---------------- 02 系统图谱 ---------------- */
  function catChipsHTML() {
    var all = '<button class="cat-btn' + (state.atlas.cat === 'all' ? ' on' : '') + '" data-cat="all">' +
      icon('grid') + '全部 <em>' + DB.systems.length + '</em></button>';
    return all + DB.categories.map(function (c) {
      var n = DB.systems.filter(function (s) { return s.cat === c.key; }).length;
      return '<button class="cat-btn' + (state.atlas.cat === c.key ? ' on' : '') + '" data-cat="' + c.key + '">' +
        icon(c.icon) + esc(c.name) + ' <em>' + n + '</em></button>';
    }).join('');
  }

  function systemCardHTML(s) {
    var fav = isFav(s.id);
    return (
      '<article class="sys-card" data-id="' + s.id + '" data-open-system="' + s.id + '" tabindex="0" role="button" aria-label="查看 ' + esc(s.name) + ' 详情">' +
        '<div class="sys-top">' +
          '<span class="sys-abbr">' + esc(s.abbr) + '</span>' +
          '<span class="sys-layer">' + esc(s.layer) + '</span>' +
          '<span class="sys-badge ' + (BADGE_CLASS[s.badge] || '') + '">' + esc(s.badge) + '</span>' +
        '</div>' +
        '<h3 class="sys-name">' + esc(s.name) + '</h3>' +
        '<p class="sys-en">' + esc(s.en) + '</p>' +
        '<p class="sys-one">' + esc(s.oneLine) + '</p>' +
        '<div class="sys-foot">' +
          '<span class="sys-cat">' + esc(catName(s.cat)) + '</span>' +
          '<button class="sys-fav' + (fav ? ' on' : '') + '" data-fav="' + s.id + '" aria-label="' + (fav ? '取消收藏' : '收藏') + '">' + icon('star') + '</button>' +
        '</div>' +
      '</article>'
    );
  }

  function skeletonCards(n) {
    var out = '';
    for (var i = 0; i < n; i++) {
      out += '<div class="sys-card">' +
        '<div class="skel" style="height:16px;width:42%"></div>' +
        '<div class="skel" style="height:20px;width:70%"></div>' +
        '<div class="skel" style="height:12px;width:88%"></div>' +
        '<div class="skel" style="height:12px;width:64%"></div>' +
        '</div>';
    }
    return out;
  }

  function renderLayerChip() {
    var row = $('.filter-row');
    var old = $('#layerChip');
    if (old) old.remove();
    if (state.atlas.layer === 'all') return;
    var layer = DB.layers.find(function (l) { return l.code === state.atlas.layer; });
    var btn = document.createElement('button');
    btn.className = 'chip on';
    btn.id = 'layerChip';
    btn.innerHTML = icon('layers') + esc(state.atlas.layer + ' ' + (layer ? layer.name : '')) + ' ×';
    btn.addEventListener('click', function () {
      state.atlas.layer = 'all';
      renderLayerChip();
      renderAtlas();
    });
    row.insertBefore(btn, $('#resultCount'));
  }

  async function renderAtlas() {
    var grid = $('#systemGrid');
    var empty = $('#atlasEmpty');
    var seq = ++atlasSeq;
    grid.innerHTML = skeletonCards(6);
    empty.hidden = true;
    $('#resultCount').textContent = '载入中…';

    var res = await API.fetchSystems({
      q: state.atlas.q,
      cat: state.atlas.cat,
      industry: state.atlas.industry,
      deploy: state.atlas.deploy,
      favOnly: state.atlas.favOnly,
      favIds: state.fav,
    });
    if (seq !== atlasSeq) return; // 丢弃过期响应

    var list = res.data.filter(function (s) {
      return state.atlas.layer === 'all' || s.layer === state.atlas.layer;
    });

    if (!list.length) {
      grid.innerHTML = '';
      empty.hidden = false;
    } else {
      grid.innerHTML = list.map(function (s, i) {
        return systemCardHTML(s).replace('class="sys-card"', 'class="sys-card" style="animation-delay:' + (i % 12) * 22 + 'ms"');
      }).join('');
      empty.hidden = true;
    }
    $('#resultCount').textContent = '命中 ' + list.length + ' 套 / 共 ' + DB.systems.length + ' 套';
    syncFavUI();
  }

  function resetAtlas() {
    state.atlas = { q: '', cat: 'all', industry: 'all', deploy: 'all', layer: 'all', favOnly: false };
    $('#atlasSearch').value = '';
    $('#industryFilter').value = 'all';
    $('#deployFilter').value = 'all';
    $('#favToggle').classList.remove('on');
    $('#favToggle').setAttribute('aria-pressed', 'false');
    renderCatRow();
    renderLayerChip();
    renderAtlas();
  }

  function renderCatRow() {
    $('#catRow').innerHTML = catChipsHTML();
    $$('#catRow .cat-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.atlas.cat = btn.getAttribute('data-cat');
        renderCatRow();
        renderAtlas();
      });
    });
  }

  function initAtlasControls() {
    $('#industryFilter').innerHTML = '<option value="all">全部行业</option>' + DB.industries.map(function (i) {
      return '<option value="' + i.key + '">' + esc(i.name) + '</option>';
    }).join('');
    $('#deployFilter').innerHTML = '<option value="all">全部方式</option>' + DB.deploys.map(function (d) {
      return '<option value="' + d.key + '">' + esc(d.name) + '</option>';
    }).join('');

    var onSearch = debounce(function (val) {
      state.atlas.q = val;
      renderAtlas();
    }, 180);
    $('#atlasSearch').addEventListener('input', function (e) { onSearch(e.target.value); });

    $('#industryFilter').addEventListener('change', function (e) {
      state.atlas.industry = e.target.value;
      renderAtlas();
    });
    $('#deployFilter').addEventListener('change', function (e) {
      state.atlas.deploy = e.target.value;
      renderAtlas();
    });
    $('#favToggle').addEventListener('click', function () {
      state.atlas.favOnly = !state.atlas.favOnly;
      this.classList.toggle('on', state.atlas.favOnly);
      this.setAttribute('aria-pressed', String(state.atlas.favOnly));
      renderAtlas();
    });
    $('#resetFilter').addEventListener('click', resetAtlas);
    $('#emptyReset').addEventListener('click', resetAtlas);

    $('#systemGrid').addEventListener('click', function (e) {
      var favBtn = e.target.closest('[data-fav]');
      if (favBtn) {
        e.stopPropagation();
        toggleFav(favBtn.getAttribute('data-fav'));
        return;
      }
      var card = e.target.closest('[data-open-system]');
      if (card) openDrawer(card.getAttribute('data-open-system'));
    });
    $('#systemGrid').addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var card = e.target.closest('[data-open-system]');
      if (card) { e.preventDefault(); openDrawer(card.getAttribute('data-open-system')); }
    });
  }

  /* ---------------- 抽屉 ---------------- */
  function findSystemByLabel(label) {
    var key = String(label).trim();
    return DB.systems.find(function (s) {
      return s.abbr === key || s.name === key || s.id === key.toLowerCase();
    });
  }

  function chainHTML(title, labels, cls) {
    var items = labels.map(function (label) {
      var target = findSystemByLabel(label);
      if (target) {
        return '<button class="d-link ' + cls + '" data-open-system="' + target.id + '">' + esc(label) + '</button>';
      }
      return '<span class="tag ' + cls + '">' + esc(label) + '</span>';
    });
    return '<div class="d-section"><h3>' + title + '</h3><div class="d-chain">' + items.join('<span class="arrow">→</span>') + '</div></div>';
  }

  function drawerHTML(s) {
    var meta = [catName(s.cat), s.layer, s.badge]
      .concat(s.deploy.map(deployName))
      .concat(s.inds.slice(0, 3).map(industryName));
    var tags = meta.map(function (t) { return '<span class="tag">' + esc(t) + '</span>'; }).join('');

    var upBlock = s.upstream.length
      ? chainHTML('上游 / 输入系统', s.upstream, 'd-tag-up')
      : '<div class="d-section"><h3>上游 / 输入系统</h3><p class="d-one" style="font-size:12.5px;color:var(--muted)">无（数据源头系统）</p></div>';
    var downBlock = s.downstream.length
      ? chainHTML('下游 / 输出系统', s.downstream, 'd-tag-down')
      : '<div class="d-section"><h3>下游 / 输出系统</h3><p class="d-one" style="font-size:12.5px;color:var(--muted)">无（末端系统）</p></div>';

    return (
      '<div class="d-section">' +
        '<h3>一句话定位</h3>' +
        '<p class="d-one">' + esc(s.oneLine) + '</p>' +
        '<div class="d-meta">' + tags + '</div>' +
      '</div>' +
      '<div class="d-section"><h3>核心模块</h3><ul class="d-list">' +
        s.modules.map(function (m) { return '<li>' + esc(m) + '</li>'; }).join('') +
      '</ul></div>' +
      '<div class="d-section"><h3>典型厂商（举例，不代表排名）</h3><div class="d-vendors">' +
        s.vendors.map(function (v) { return '<span class="d-vendor">' + esc(v) + '</span>'; }).join('') +
      '</div></div>' +
      upBlock +
      downBlock +
      '<div class="d-section"><h3>选型 / 落地要点</h3>' +
        s.tips.map(function (t) { return '<div class="d-tip">' + icon('check') + '<span>' + esc(t) + '</span></div>'; }).join('') +
      '</div>' +
      '<div class="d-section"><h3>常见坑</h3>' +
        s.risks.map(function (r) { return '<div class="d-risk">' + icon('alert') + '<span>' + esc(r) + '</span></div>'; }).join('') +
      '</div>' +
      '<div class="d-section"><div class="d-actions">' +
        '<button class="btn ' + (isFav(s.id) ? 'btn-primary' : '') + '" data-fav="' + s.id + '">' + icon('star') +
          (isFav(s.id) ? '已收藏' : '加入收藏') + '</button>' +
        '<button class="btn btn-ghost" data-close-drawer>' + icon('x') + '关闭</button>' +
      '</div></div>'
    );
  }

  async function openDrawer(id) {
    var s = DB.systemMap[id];
    if (!s) return;
    state.drawerId = id;
    $('#drawer').classList.add('on');
    $('#drawer').setAttribute('aria-hidden', 'false');
    $('.drawer-scrim').classList.add('on');
    $('#drawerKicker').textContent = 'SYSTEM / ' + s.abbr;
    $('#drawerTitle').textContent = s.name;

    var body = $('#drawerBody');
    body.innerHTML =
      '<div class="d-section"><div class="skel" style="height:16px;width:92%"></div>' +
      '<div class="skel" style="height:16px;width:74%;margin-top:8px"></div></div>' +
      '<div class="d-section">' + skeletonCards(1) + '</div>';

    var res = await API.fetchSystemDetail(id);
    if (state.drawerId !== id || !res.data) return;
    body.innerHTML = drawerHTML(res.data);
    syncFavUI();
  }

  function closeDrawer() {
    state.drawerId = null;
    $('#drawer').classList.remove('on');
    $('#drawer').setAttribute('aria-hidden', 'true');
    $('.drawer-scrim').classList.remove('on');
  }

  /* ---------------- 03 数据链路 ---------------- */
  function renderFlow() {
    var rail = $('#flowRail');
    rail.innerHTML = DB.flow.map(function (f, i) {
      return '<button class="flow-step' + (i === state.flowIndex ? ' on' : '') + '" role="tab" aria-selected="' + (i === state.flowIndex) + '" data-flow="' + i + '">' +
        '<span class="fs-no">' + esc(f.no) + '</span>' +
        '<span class="fs-title">' + esc(f.title) + '</span>' +
      '</button>';
    }).join('');
    renderFlowDetail();
  }

  function renderFlowDetail() {
    var f = DB.flow[state.flowIndex];
    var panel = $('#flowDetail');
    panel.setAttribute('data-no', f.no);
    panel.innerHTML =
      '<h2>' + esc(f.no) + ' · ' + esc(f.title) + '</h2>' +
      '<div class="fd-sys">' +
        f.systems.map(function (id) {
          var s = DB.systemMap[id];
          if (!s) return '';
          return '<button class="d-link" data-open-system="' + id + '">' + esc(s.abbr) + ' · ' + esc(s.name) + '</button>';
        }).join('') +
      '</div>' +
      '<p class="fd-desc">' + esc(f.detail) + '</p>' +
      '<div class="fd-grid">' +
        '<div class="fd-cell"><span class="lbl">数据对象</span><p>' + esc(f.object) + '</p></div>' +
        '<div class="fd-cell"><span class="lbl">输入</span><p>' + esc(f.in) + '</p></div>' +
        '<div class="fd-cell"><span class="lbl">输出</span><p>' + esc(f.out) + '</p></div>' +
      '</div>' +
      '<div class="fd-risk">' + icon('alert') + '<span>' + esc(f.risk) + '</span></div>';
  }

  function initFlow() {
    $('#flowRail').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-flow]');
      if (!btn) return;
      state.flowIndex = Number(btn.getAttribute('data-flow'));
      $$('#flowRail .flow-step').forEach(function (b, i) {
        b.classList.toggle('on', i === state.flowIndex);
        b.setAttribute('aria-selected', String(i === state.flowIndex));
      });
      renderFlowDetail();
    });
  }

  /* ---------------- 04 选型路线 ---------------- */
  function renderPaths() {
    $('#pathTabs').innerHTML = DB.paths.map(function (p) {
      return '<button class="tab' + (p.key === state.pathKey ? ' on' : '') + '" data-path="' + p.key + '" role="tab" aria-selected="' + (p.key === state.pathKey) + '">' + esc(p.name) + '</button>';
    }).join('');

    var p = DB.paths.find(function (x) { return x.key === state.pathKey; }) || DB.paths[0];
    var panel = $('#pathPanel');
    panel.innerHTML =
      '<div class="path-head">' +
        '<div><h2>' + esc(p.name) + '</h2><p class="path-sub">' + esc(p.sub) + '</p></div>' +
        '<p class="path-principle">' + esc(p.principle) + '</p>' +
      '</div>' +
      '<div class="phase-list">' +
        p.phases.map(function (ph, i) {
          return '<div class="phase">' +
            '<div class="phase-stage"><b>0' + (i + 1) + '</b>' + esc(ph.stage) + '</div>' +
            '<div class="phase-body">' +
              '<h3>' + esc(ph.title) + '</h3>' +
              '<p>' + esc(ph.why) + '</p>' +
              '<div class="phase-tags">' +
                '<span class="invest invest-' + esc(ph.invest) + '">投入 ' + esc(ph.invest) + '</span>' +
                ph.systems.map(function (id) {
                  var s = DB.systemMap[id];
                  return s ? '<button class="d-link" data-open-system="' + id + '">' + esc(s.abbr) + '</button>' : '';
                }).join('') +
              '</div>' +
            '</div>' +
          '</div>';
        }).join('') +
      '</div>' +
      '<div class="avoid"><h4>' + icon('alert') + '这条路上最容易踩的坑</h4><ul>' +
        p.avoid.map(function (a) { return '<li>' + esc(a) + '</li>'; }).join('') +
      '</ul></div>';
  }

  function initPaths() {
    $('#pathTabs').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-path]');
      if (!btn) return;
      state.pathKey = btn.getAttribute('data-path');
      renderPaths();
    });
  }

  /* ---------------- 05 术语 ---------------- */
  function renderTagRow() {
    var tags = [];
    DB.glossary.forEach(function (g) { if (tags.indexOf(g.tag) < 0) tags.push(g.tag); });
    var html = '<button class="cat-btn' + (state.glossary.tag === 'all' ? ' on' : '') + '" data-tag="all">' + icon('grid') + '全部 <em>' + DB.glossary.length + '</em></button>';
    html += tags.map(function (t) {
      var n = DB.glossary.filter(function (g) { return g.tag === t; }).length;
      return '<button class="cat-btn' + (state.glossary.tag === t ? ' on' : '') + '" data-tag="' + esc(t) + '">' + esc(t) + ' <em>' + n + '</em></button>';
    }).join('');
    $('#tagRow').innerHTML = html;
  }

  async function renderGlossary() {
    var seq = ++glossSeq;
    var list = $('#glossList');
    var empty = $('#glossEmpty');
    var res = await API.fetchGlossary({ q: state.glossary.q, tag: state.glossary.tag });
    if (seq !== glossSeq) return;
    if (!res.data.length) {
      list.innerHTML = '';
      empty.hidden = false;
      return;
    }
    empty.hidden = true;
    list.innerHTML = res.data.map(function (g) {
      return '<article class="gloss-item">' +
        '<div class="gloss-top">' +
          '<span class="gloss-term">' + esc(g.term) + '</span>' +
          '<span class="gloss-en">' + esc(g.en) + '</span>' +
          '<span class="gloss-tag">' + esc(g.tag) + '</span>' +
        '</div>' +
        '<p class="gloss-def">' + esc(g.def) + '</p>' +
      '</article>';
    }).join('');
  }

  function initGlossary() {
    renderTagRow();
    var onSearch = debounce(function (val) {
      state.glossary.q = val;
      renderGlossary();
    }, 160);
    $('#glossarySearch').addEventListener('input', function (e) { onSearch(e.target.value); });
    $('#tagRow').addEventListener('click', function (e) {
      var btn = e.target.closest('[data-tag]');
      if (!btn) return;
      state.glossary.tag = btn.getAttribute('data-tag');
      renderTagRow();
      renderGlossary();
    });
    $('#glossaryReset').addEventListener('click', function () {
      state.glossary = { q: '', tag: 'all' };
      $('#glossarySearch').value = '';
      renderTagRow();
      renderGlossary();
    });
  }

  /* ---------------- 06 成熟度自评 ---------------- */
  function localScore() {
    var total = 0;
    DB.assess.forEach(function (q) {
      var idx = state.answers[q.id];
      if (typeof idx === 'number' && q.opts[idx]) total += q.opts[idx].s;
    });
    return total;
  }

  function answeredCount() {
    return DB.assess.filter(function (q) { return typeof state.answers[q.id] === 'number'; }).length;
  }

  function renderAssessForm() {
    $('#assessForm').innerHTML = DB.assess.map(function (q, qi) {
      var opts = q.opts.map(function (o, oi) {
        var on = state.answers[q.id] === oi;
        return '<label class="opt' + (on ? ' on' : '') + '" data-q="' + q.id + '" data-o="' + oi + '">' +
          '<input type="radio" name="' + q.id + '" value="' + oi + '"' + (on ? ' checked' : '') + '>' +
          '<span class="dot"></span><span>' + esc(o.t) + '</span>' +
        '</label>';
      }).join('');
      return '<div class="q-card">' +
        '<div class="q-title"><span class="q-no">Q' + (qi + 1) + '</span><span>' + esc(q.q) + '</span></div>' +
        '<div class="opt-list">' + opts + '</div>' +
      '</div>';
    }).join('');
  }

  function syncAssessUI() {
    var score = localScore();
    var max = DB.assess.length * 3;
    var done = answeredCount();
    $('#scoreValue').textContent = String(score);
    $('#scoreBar').style.width = Math.round((score / max) * 100) + '%';

    if (done < DB.assess.length) {
      $('#scoreHint').textContent = '已完成 ' + done + ' / ' + DB.assess.length + ' 题。答完后给出档位判断与下一步建议。';
      $('#levelCard').hidden = true;
    } else {
      $('#scoreHint').textContent = '六道题已完成，正在生成档位判断…';
      submitAssessment();
    }
  }

  async function submitAssessment() {
    var seq = ++assessSeq;
    var res = await API.submitAssessment({ answers: state.answers });
    if (seq !== assessSeq) return;
    var d = res.data;
    $('#scoreHint').textContent = '当前得分 ' + d.score + ' / ' + d.max + '，数据只保存在本机。';
    var card = $('#levelCard');
    card.hidden = false;
    card.innerHTML =
      '<span class="level-badge">LEVEL · ' + esc(d.level) + '</span>' +
      '<h3>' + esc(d.level) + '</h3>' +
      '<p>' + esc(d.desc) + '</p>' +
      '<ul>' + d.actions.map(function (a) { return '<li>' + icon('check') + '<span>' + esc(a) + '</span></li>'; }).join('') + '</ul>';
  }

  function initAssess() {
    renderAssessForm();
    syncAssessUI();

    $('#assessForm').addEventListener('click', function (e) {
      var opt = e.target.closest('.opt');
      if (!opt) return;
      e.preventDefault();
      var qid = opt.getAttribute('data-q');
      var oi = Number(opt.getAttribute('data-o'));
      state.answers[qid] = oi;
      writeStore('fsa:answers', state.answers);
      $$('.opt[data-q="' + qid + '"]').forEach(function (el) {
        el.classList.toggle('on', Number(el.getAttribute('data-o')) === oi);
      });
      syncAssessUI();
    });

    $('#resetAssess').addEventListener('click', function () {
      state.answers = {};
      writeStore('fsa:answers', {});
      assessSeq++;
      renderAssessForm();
      syncAssessUI();
      $('#levelCard').hidden = true;
      toast('已清空作答');
    });
  }

  /* ---------------- 侧边栏（移动端） ---------------- */
  function openSidebar() {
    $('#sidebar').classList.add('open');
    $('.sidebar-scrim').classList.add('on');
  }
  function closeSidebar() {
    $('#sidebar').classList.remove('open');
    $('.sidebar-scrim').classList.remove('on');
  }

  /* ---------------- 全局事件 ---------------- */
  function bindGlobal() {
    document.addEventListener('click', function (e) {
      var sysBtn = e.target.closest('[data-open-system]');
      if (sysBtn && !sysBtn.closest('#systemGrid')) {
        openDrawer(sysBtn.getAttribute('data-open-system'));
        return;
      }
      var favBtn = e.target.closest('[data-fav]');
      if (favBtn && !favBtn.closest('#systemGrid')) {
        toggleFav(favBtn.getAttribute('data-fav'));
        if (state.drawerId && DB.systemMap[state.drawerId]) {
          $('#drawerBody').innerHTML = drawerHTML(DB.systemMap[state.drawerId]);
          syncFavUI();
        }
        return;
      }
      if (e.target.closest('[data-close-drawer]')) closeDrawer();
      if (e.target.closest('[data-open-sidebar]')) openSidebar();
      if (e.target.closest('[data-close-sidebar]')) closeSidebar();
      var atlasJump = e.target.closest('[data-open-atlas]');
      if (atlasJump) {
        go('atlas');
        setTimeout(function () { $('#atlasSearch').focus(); }, 260);
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { closeDrawer(); closeSidebar(); }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        go('atlas');
        setTimeout(function () { $('#atlasSearch').focus(); }, 120);
      }
    });
  }

  /* ---------------- 启动 ---------------- */
  function init() {
    $('#topStat').textContent = DB.systems.length + ' 套系统';
    renderOverview();
    renderCatRow();
    initAtlasControls();
    initFlow();
    initPaths();
    initGlossary();
    initAssess();
    bindGlobal();
    syncFavUI();

    setRoute(parseRoute());
    if (!location.hash) location.replace('#/overview');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
