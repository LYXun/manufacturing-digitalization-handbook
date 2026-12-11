/* ============================================================
 * api.js — 服务层（当前返回 mock，接口形状即未来真实 API 形状）
 * 约定：所有函数返回 Promise，带模拟网络延迟，便于展示 loading 态。
 * 接入后端时，仅替换函数体为 fetch(...)，保持入参/出参结构不变。
 * ============================================================ */

function __delay(ms) {
  return new Promise(function (resolve) { setTimeout(resolve, ms); });
}

/** 关键词匹配：名称 / 缩写 / 英文名 / 厂商 */
function __matchSystem(s, q) {
  if (!q) return true;
  var k = q.toLowerCase();
  return (
    s.name.toLowerCase().indexOf(k) > -1 ||
    s.abbr.toLowerCase().indexOf(k) > -1 ||
    (s.en || '').toLowerCase().indexOf(k) > -1 ||
    (s.oneLine || '').toLowerCase().indexOf(k) > -1 ||
    s.vendors.some(function (v) { return v.toLowerCase().indexOf(k) > -1; })
  );
}

const API = {
  /**
   * GET /api/systems?q=&cat=&industry=&deploy=&favOnly=
   * res: { code: 0, data: System[], total: number }
   */
  fetchSystems: async function (query) {
    const q = (query || {});
    await __delay(220);
    // TODO: replace with fetch('/api/systems?...')
    let list = DB.systems.filter(function (s) {
      if (q.cat && q.cat !== 'all' && s.cat !== q.cat) return false;
      if (q.industry && q.industry !== 'all' && s.inds.indexOf(q.industry) < 0) return false;
      if (q.deploy && q.deploy !== 'all' && s.deploy.indexOf(q.deploy) < 0) return false;
      if (q.favOnly && (q.favIds || []).indexOf(s.id) < 0) return false;
      if (!__matchSystem(s, (q.q || '').trim())) return false;
      return true;
    });
    return { code: 0, data: list, total: list.length };
  },

  /**
   * GET /api/systems/:id
   * res: { code: 0, data: { ...system, related: {up:[], down:[]} } }
   */
  fetchSystemDetail: async function (id) {
    await __delay(260);
    // TODO: replace with fetch('/api/systems/' + id)
    const s = DB.systemMap[id];
    if (!s) return { code: 404, data: null };
    return { code: 0, data: s };
  },

  /**
   * GET /api/glossary?q=&tag=
   * res: { code: 0, data: GlossaryItem[] }
   */
  fetchGlossary: async function (query) {
    const q = (query || {});
    await __delay(140);
    // TODO: replace with fetch('/api/glossary?...')
    const k = (q.q || '').trim().toLowerCase();
    const list = DB.glossary.filter(function (g) {
      if (q.tag && q.tag !== 'all' && g.tag !== q.tag) return false;
      if (!k) return true;
      return (
        g.term.toLowerCase().indexOf(k) > -1 ||
        (g.en || '').toLowerCase().indexOf(k) > -1 ||
        g.def.toLowerCase().indexOf(k) > -1
      );
    });
    return { code: 0, data: list };
  },

  /**
   * POST /api/assessment
   * req: { answers: { q1: 2, q2: 1, ... } }
   * res: { code: 0, data: { score, max, level, desc, actions[] } }
   */
  submitAssessment: async function (payload) {
    await __delay(300);
    // TODO: replace with fetch('/api/assessment', { method:'POST', body })
    const answers = (payload && payload.answers) || {};
    let score = 0;
    DB.assess.forEach(function (q) {
      const idx = answers[q.id];
      if (typeof idx === 'number' && q.opts[idx]) score += q.opts[idx].s;
    });
    const max = DB.assess.length * 3;
    const level = DB.levels.find(function (l) { return score >= l.min && score <= l.max; }) || DB.levels[0];
    return {
      code: 0,
      data: { score: score, max: max, level: level.name, desc: level.desc, actions: level.actions },
    };
  },
};
