/* ============================================================
 * data/metrics.js — 指标库（全站唯一）
 * 消费方：implementation-plan（指标卡）、tools（生成器输出）。
 * 目标值为通用参考，落地时须按企业实际基线校准。
 * ============================================================ */

const METRICS = [
  {
    code: 'OTD', name: '订单准交率',
    formula: '按期交付订单行 ÷ 应交付订单行 × 100%',
    base: '基线待测', target: '≥ 92%', owner: '计划经理',
    source: 'ERP', freq: '周',
  },
  {
    code: 'KIT', name: '物料齐套率',
    formula: '齐套工单 ÷ 计划开工工单 × 100%',
    base: '60–70%', target: '≥ 90%', owner: '计划经理',
    source: 'MES + WMS', freq: '日',
  },
  {
    code: 'RPT', name: '报工及时率',
    formula: '班次结束后 2 小时内报工工序 ÷ 应报工序',
    base: '无统计', target: '≥ 95%', owner: '车间主任',
    source: 'MES', freq: '日',
  },
  {
    code: 'FPY', name: '一次合格率',
    formula: '一次检验合格数 ÷ 投产数 × 100%',
    base: '90–95%', target: '+3pp', owner: '质量经理',
    source: 'QMS', freq: '日',
  },
  {
    code: 'OEE', name: '设备综合效率',
    formula: '时间开动率 × 性能开动率 × 合格品率',
    base: '55–65%', target: '≥ 75%', owner: '设备经理',
    source: 'MDC / MES', freq: '周',
  },
  {
    code: 'INV', name: '库存准确率',
    formula: '盘点相符 SKU 数 ÷ 盘点 SKU 数 × 100%',
    base: '85–92%', target: '≥ 98%', owner: '仓储主管',
    source: 'WMS', freq: '月',
  },
  {
    code: 'CLOSE', name: '月结天数',
    formula: '次月财务关账完成所需的自然日天数',
    base: '8–12 天', target: '≤ 5 天', owner: '财务经理',
    source: 'ERP', freq: '月',
  },
  {
    code: 'MDM', name: '主数据准确率',
    formula: '抽检合格物料数 ÷ 抽检物料数 × 100%',
    base: '无基准', target: '≥ 99%', owner: '数据管家',
    source: 'MDM', freq: '月',
  },
];

const METRIC_MAP = METRICS.reduce(function (acc, m) { acc[m.code] = m; return acc; }, {});
