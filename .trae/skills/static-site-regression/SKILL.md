# static-site-regression

制造业数字化手册项目的一键回归测试。

## 何时触发

用户说「跑一下回归」「验收一下」「跑测试」「测一下改有没有坏」「跑一下 check」，
或任务结束前要确认站点没有结构性损坏时。

任何改动触及以下任一区域，都应当先跑再交付：

- `data/*.js`（数据源）
- `*.html` / `**/*.html`（页面结构、版本号、锚点）
- `tools/generator.js`（建设清单生成器）
- `industry/app.js`（行业版切换）
- 全站相对链接、hash 路由

## 操作流程

1. 在项目根目录执行：

   ```
   node scripts/check/run-all.js
   ```

2. 解读输出——run-all 会依次跑 5 个子脚本，任一 FAIL 则整体 exit 1：

   | 脚本 | 检查什么 | FAIL 通常意味着 |
   |---|---|---|
   | `data-check.js` | 行业档案引用的系统/指标/痛点必须在 `ATLAS` / `METRICS` / `PAINS` 里存在 | 新加了系统但没进 atlas.js，或指标 id 拼错 |
   | `html-check.js` | plan 25 个任务 id 唯一 + ph1–ph4 锚点；tools V1.5；industry V1.2 | 加删任务没同步数量 / 锚点名改了 |
   | `link-check.js` | 全站 223 条相对链接文件存在性；hash 路由 `#/xxx` 匹配 `data-view` 或 `id="view-xxx"` | 页面挪位置、删文件、改了 hash 但链接没更 |
   | `industry-render.js` | 最小 DOM 桩加载真实 app.js，4 个深链各 13 项断言（tab 激活 / 四步标题 / 专属系统 chip / 目标值 / 硬约束 / 集团提示条等） | 改 app.js 时破了行业切换逻辑 |
   | `generator-scenarios.js` | 最小 DOM 桩加载真实 generator.js，11 场景断言（有推荐 / ≤9 条 / 无重复 / 已具备不重复 / 行业版走行业路线 / 集团+行业混合路线首步含 MDM·BI·iPaaS / 专属系统 GMP·MES-L3·SPC 出现） | 改 generator 打分或路线解析时破了边界条件 |

3. 修完再跑一次，直到 `5 / 5 通过` 才算过关。

4. 交付时告诉用户「回归 5/5 通过」。

## 注意

- 零依赖：全部用 Node 内置模块（fs / path / vm / child_process）。
- 不要手工在临时目录写脚本，复用 `scripts/check/` 里的。
- 新增页面或场景（比如多一个行业 profile、多一个阶段）后，记得对应扩充测试覆盖。
