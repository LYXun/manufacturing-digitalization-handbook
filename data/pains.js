/* ============================================================
 * data/pains.js — 生成器专用规则数据
 * 痛点 → 系统权重 / 指标 / 风险；规模与数据基础 → 路线修正。
 * 系统 id 必须能在 data/atlas.js 的 ATLAS.systemMap 中找到。
 * ============================================================ */

const SCALES = [
  { key: 'small', name: '200 人以下 · 单厂', pathKey: 'small' },
  { key: 'grow',  name: '200–1000 人 · 多车间', pathKey: 'grow' },
  { key: 'group', name: '集团 · 多基地', pathKey: 'group' },
];

/* 流程类行业：非集团时默认走流程行业路线 */
const PROCESS_INDUSTRIES = ['process', 'pharma', 'steel'];

const FOUNDATIONS = [
  {
    key: 'weak', name: '基础薄弱',
    desc: '无统一编码，纸质单据与 Excel 为主',
    boost: { aidc: 3, mdm: 3, erp: 2, wms: 1 },
    damp: { aps: 3, dt: 4, llm: 4, sim: 3, aiqc: 2, phm: 2, bi: 8, ipaas: 4 },
    note: '先补编码与账实，暂缓高级排程、数字孪生与大模型应用。',
  },
  {
    key: 'partial', name: '局部信息化',
    desc: '已有 ERP 或单点系统，但系统之间不通',
    boost: { mdm: 2, ipaas: 2, mes: 1 },
    damp: { dt: 2, llm: 2 },
    note: '重点在打通主链路、统一主数据与指标口径，而不是继续加系统。',
  },
  {
    key: 'solid', name: '主链路已通',
    desc: 'ERP / MES / WMS 基本贯通，数据可信',
    boost: { aps: 3, bi: 2, spc: 2, phm: 1 },
    damp: {},
    note: '可把资源投向有限产能排程、质量闭环与数据应用。',
  },
];

const EXISTING_OPTIONS = ['erp', 'plm', 'mes', 'wms', 'aps', 'qms', 'scada'];

const PAINS = [
  {
    id: 'inventory', name: '库存账实不符',
    desc: '系统有库存、货架没有；盘点靠月底突击',
    systems: [
      { id: 'wms', w: 3, why: '库位、批次与波次管理是账实一致的前提' },
      { id: 'aidc', w: 3, why: '先让物料、库位、工单可被机器识别' },
      { id: 'erp', w: 2, why: '统一库存与存货核算口径，避免两套账' },
    ],
    metrics: ['INV', 'CLOSE'],
    risk: '只做系统不盘期初，账实差异会被原样搬进新系统。',
  },
  {
    id: 'planning', name: '计划靠经验、插单混乱',
    desc: '交期靠拍脑袋，周计划天天改，车间不认排产',
    systems: [
      { id: 'aps', w: 3, why: '在有限产能与物料约束下给出可执行排程' },
      { id: 'capp', w: 2, why: '标准工时与工艺路线是排程可信的前提' },
      { id: 'scm', w: 2, why: '把需求、库存与产能放进同一套计划逻辑' },
    ],
    metrics: ['OTD', 'KIT'],
    risk: '工时不准就上 APS，只会把错误排得更精致。',
  },
  {
    id: 'visibility', name: '进度不透明、报工靠补录',
    desc: '在制靠找、进度靠问，班后集中补数据',
    systems: [
      { id: 'mes', w: 3, why: '工序级派工与扫码报工，让在制与进度实时可见' },
      { id: 'andon', w: 2, why: '异常在节拍内被看见并升级，而不是班后复盘' },
      { id: 'labor', w: 1, why: '工时与绩效同源，减少月底对数' },
    ],
    metrics: ['RPT', 'OTD'],
    risk: '报工点设计过多，现场会代扫或补录，数据反而更假。',
  },
  {
    id: 'quality', name: '质量追溯难、客诉反复',
    desc: '出问题追不到工序与批次，检验记录靠补填',
    systems: [
      { id: 'qms', w: 3, why: '检验标准、不合格处置与质量档案闭环' },
      { id: 'mes', w: 2, why: '追溯链条依赖工单、批次与工序记录' },
      { id: 'spc', w: 2, why: '用控制图在出废品前发现趋势偏移' },
    ],
    metrics: ['FPY'],
    risk: '检验记录若不能反向冻结库存与在制，等于只做了台账。',
  },
  {
    id: 'downtime', name: '设备停机多、OEE 算不清',
    desc: '停机原因随手填，保养计划不执行，维修靠救火',
    systems: [
      { id: 'eam', w: 3, why: '台账、点检、保养与维修工单形成闭环' },
      { id: 'mdc', w: 2, why: '采集真实运行与停机状态，OEE 才可信' },
      { id: 'scada', w: 2, why: '把分散设备状态汇总成可监控的画面与历史' },
    ],
    metrics: ['OEE'],
    risk: '只采集状态不建立响应责任，数据会躺在系统里没人用。',
  },
  {
    id: 'engineering', name: '图纸 / BOM / 工艺版本混乱',
    desc: '改一处忘三处，设计与制造 BOM 两拨人各维护一套',
    systems: [
      { id: 'plm', w: 3, why: '统一图文档、BOM 版本与工程变更流程' },
      { id: 'pdm', w: 2, why: '先解决“哪张图是有效的”这一件事' },
      { id: 'bom', w: 3, why: '明确 EBOM / MBOM / 成本 BOM 的转换与口径' },
      { id: 'capp', w: 2, why: '把设计数据翻译成可执行的工艺路线' },
    ],
    metrics: ['MDM', 'FPY'],
    risk: 'PLM 若上成“高级网盘”，版本依旧失控，只是换了个地方乱。',
  },
  {
    id: 'costing', name: '成本算不清、月结慢',
    desc: '成本靠月末拍分摊率，看不清每张订单赚不赚钱',
    systems: [
      { id: 'fin', w: 3, why: '把料工费归集到工单与产品，支撑订单级毛利' },
      { id: 'erp', w: 2, why: '业务与财务同源，减少凭证补录' },
      { id: 'bi', w: 1, why: '统一指标口径，经营看板不再各说各话' },
    ],
    metrics: ['CLOSE', 'OTD'],
    risk: 'MES 报工与 WMS 领料颗粒度对不上，成本只能继续拍分摊率。',
  },
  {
    id: 'scattered', name: '数据散落、报表靠拼',
    desc: '每个部门一套口径，开会先吵数据，接口点对点拉线',
    systems: [
      { id: 'mdm', w: 3, why: '一物一码与唯一权威源，是一切对账的前提' },
      { id: 'bi', w: 3, why: '统一指标体系与经营看板' },
      { id: 'ipaas', w: 2, why: '接口集中管理，失败可见、可对账' },
      { id: 'iiot', w: 1, why: '设备与业务数据统一接入，供后续分析复用' },
    ],
    metrics: ['MDM', 'CLOSE'],
    risk: '先建平台再找场景，最后往往只剩一块大屏。',
  },
];
