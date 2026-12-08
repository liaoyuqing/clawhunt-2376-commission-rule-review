# 提成规则版本对比与审批页（会员空间平台 · 工作台）

ClawHunt 订单 #2376 —— 【S6-COMM-018】会员空间平台 · 工作台提成规则版本对比与审批页。

本仓库交付两个页面：

| 路由 | 页面 | 说明 |
| --- | --- | --- |
| `/commission/approvals` | 待审批列表页 | 列出全部待审批版本、提交人与提交时间，按提交时间升序 |
| `/commission/rules/versions/:vid/review` | 版本审批详情页 | 版本信息 + 与当前生效版本的差异视图 + 影响预估 + 批准/驳回/撤回 |

## 1. 技术栈与依赖

| 类别 | 选型 | 版本 |
| --- | --- | --- |
| 视图层 | React + TypeScript | React 18.3.1 / TypeScript 5.6.3 |
| 构建 | Vite | 5.4.8 |
| 路由 | react-router-dom | 6.26.2 |
| 组件库 | TDesign React（样式与图标已引入；本页差异视图用自绘表格以保证差异配色可精确断言） | tdesign-react 1.10.3 / tdesign-icons-react 0.3.5 |
| 组件测试 | Vitest + Testing Library | vitest 2.1.3 / @testing-library/react 16.0.1 / jsdom 25.0.1 |
| 截图 | Playwright（playwright-core 1.65.2 + 本机 Chromium） | 真实渲染截取 |

**运行环境**：Node.js **18 及以上**（devDependencies 的最低要求：vite 5.4 / vitest 2.1 / jsdom 25），用 **npm** 装依赖与跑脚本。本机实测环境为 Node v26.13.1 + npm 11.20.0（`node -v` 原文，仅为实测记录，**不是最低版本要求**；LTS 20/22 同样适用）。

**依赖装法**：

```bash
# 标准流程：npm 安装（package.json 已锁定全部版本）
npm install
```

开发时另可用本工作区的共享依赖池加速（工程侧只留 junction，`node_modules` 落在共享池的同指纹桶里，只是加速手段，不影响可复现性）：

```bash
node <skill>/scripts/deps-pool.mjs link . --apply
```

共享池方式下 `node_modules` 是指向共享目录的 junction，仓库里只保留 `package.json` 里的版本声明；
用方式二装出来的 `node_modules` 同理不进仓库（见 `.gitignore`）。

**外部依赖与权限**：无。本单不连接数据库、缓存或第三方服务；接口全部是本地 mock（`src/mock/api.ts`），不需要任何账号或密钥。

## 2. 运行

```bash
# 开发服务器（监听本机回环地址 5188，绑定见 vite.config.ts 的 server.host）
npm run dev
# 浏览器打开本机回环地址 5188 端口的 /commission/approvals

# 类型检查
npm run typecheck

# 单元 / 组件测试
npm test

# 生产构建
npm run build

# 离线校验 15 张证据截图（字节数 + SHA-256 + 抓图时记录的 DOM 断言，不需要浏览器）
npm run verify:shots

# 可选：重新生成证据截图（需要 Playwright + Chromium，会自己起 dev server）
npm run shots
# 可选：重出截图后重算 manifest（否则 verify:shots 会按设计报差异）
npm run shots:manifest
```

### 2.1 标准复现（五步，全程离线、不需要浏览器）

```bash
npm install          # 1. 装依赖（版本由 package.json 锁定）
npm test             # 2. 组件测试：13 个文件 41 条
npx tsc --noEmit     # 3. 类型检查
npm run build        # 4. 生产构建
npm run verify:shots # 5. 校验 15 张证据截图（hash + 抓图时的 DOM 断言）
```

五步都不联网抓数据、不启动浏览器、不需要任何密钥或环境变量。第 5 步的校验器是 `scripts/verify-shots.mjs`（纯 Node 标准库），做三段校验：

1. **文件本身**：逐张比对 `evidence/` 下文件的**存在性、字节数、SHA-256** 与 `docs/checks/shots-manifest.json`；
2. **画面内容**：逐张核对 `docs/checks/capture-report.json` 里抓图瞬间从真实 DOM 读到的断言（如「批准按钮数 = 0」「确认驳回 disabled = true」），要求每条 `pass=true` 且 `expected === actual`；
3. **对应关系**：manifest 与 capture-report 的文件名一一对应，不多不少。

全对时打印 `15/15 evidence files verified（hash + DOM assertions）` 并以 0 退出，任一不符会打印具体差异并以 1 退出。

### 2.2 环境变量与演示登录

演示身份与登录码**全部**从环境变量读取，代码里没有任何默认身份兜底、没有账号常量。九项缺一不可：

| 变量 | 含义 |
| --- | --- |
| `VITE_DEMO_SUBMITTER_ID` / `VITE_DEMO_SUBMITTER_NAME` | 本单提交人（无审批权） |
| `VITE_DEMO_REVIEWER_ID` / `VITE_DEMO_REVIEWER_NAME` | 本单审核人（有 `commission.rule.approve`） |
| `VITE_DEMO_OTHER_ID` / `VITE_DEMO_OTHER_NAME` | 第三个审批人（非提交人、非本版本审核人） |
| `VITE_DEMO_CODE_SUBMITTER` | 提交人登录码 |
| `VITE_DEMO_CODE_REVIEWER` | 审核人登录码 |
| `VITE_DEMO_CODE_OTHER` | 第三审批人登录码 |

```bash
cp .env.example .env   # 按样例填九项；任一缺失或为空，应用只显示「配置缺失」页
```

登录流程：

1. 未登录时打开任意路由都先渲染登录页（只有「演示登录码」一个输入框，不展示任何码或身份提示）。
2. 输入的码只与三个 `VITE_DEMO_CODE_*` 比对；码错误（含空串）统一提示「登录码无效」，不建立会话。
3. 成功后 token 存 `sessionStorage`，服务层用**内存会话表** `resolveSession(token)` 取当前用户；页面刷新可恢复，关闭标签页后内存表清空。
4. 「退出登录」清空 token 与内存表项，回到登录页。

三个演示角色：

| 登录码变量 | 身份 | 权限与行为 |
| --- | --- | --- |
| `VITE_DEMO_CODE_REVIEWER` | 王磊（本单审核人） | 有 `commission.rule.approve`，可批准/驳回 |
| `VITE_DEMO_CODE_SUBMITTER` | 李哲（本单提交人，与审核人是两个人） | 只显示「撤回提交」，批准/驳回与驳回原因输入都不渲染 |
| `VITE_DEMO_CODE_OTHER` | 陈可（第三审批人，既非提交人也非本版本审核人） | 有 `commission.rule.approve`，同样可批准/驳回 |

不再支持 `?viewer=` / `?as=` 切身份；**身份不来自 URL、localStorage 明文或代码常量**，只来自登录码换取的会话。这些变量只用于本地演示与截图；生产环境由登录会话 `GET /api/v1/me` 注入当前用户，不读这些变量。

## 3. 逐条测试与预期输出

共 13 个测试文件、41 条用例，全部用 Vitest + Testing Library。运行 `npm test` 的预期结尾输出：

```
 Test Files  13 passed (13)
      Tests  41 passed (41)
```

逐条对应关系（文件 → 用例 → 断言内容 → 提案承诺）：

| # | 测试文件 | 用例 | 断言要点 | 对应提案承诺 / AC |
| --- | --- | --- | --- | --- |
| 1 | `tests/approvals-list.test.tsx` | 按提交时间升序渲染全部待审批版本 | 表头 1 行 + 数据 3 行；提交时间列非降序；首行是 mock 里最早提交的 `示例会员服务费规则表 v2` | 提案「待审批列表按 submitted_at 升序」 |
| 2 | `tests/approvals-list.test.tsx` | 列表项带提交人与提交时间，并给出变更条数 | 首行提交人 = 提交时间 = mock 数据，变更条数与 diff 统计一致 | 提案「表格列：版本号、规则表名、提交人、提交时间、变更条数、操作」 |
| 3 | `tests/diff-groups.test.tsx` | 按 新增 → 删除 → 修改 → 仅调序 的顺序渲染四个分组 | `[data-diff-section]` 顺序断言为 added/removed/modified/reordered | 提案「分组顺序固定为 新增 → 删除 → 修改 → 仅调序」 |
| 4 | `tests/diff-groups.test.tsx` | 每组显示条数徽标，空组整组不渲染 | 四组徽标依次为 1/1/2/1 条；清空删除与仅调序后这两组整组消失，且不存在「0 条」 | 提案「每组带条数徽标；某组为空则不渲染整组，不显示「0 条」」 |
| 5 | `tests/diff-groups.test.tsx` | 新增行浅绿底、删除行浅红底并带标签 | 新增行 class 含 `diff-row-added`、标签文案「新增」；删除行 class 含 `diff-row-removed`、标签「删除」、名称有删除线样式 | 提案「新增行 整行浅绿底…删除行 整行浅红底…名称删除线」/ AC1 |
| 6 | `tests/diff-groups.test.tsx` | 仅调序分组显示 旧序 → 新序 | 文本为「旧序 3 → 新序 2」 | 提案「显示 `旧序 {n} → 新序 {m}`」/ AC1 |
| 7 | `tests/modified-compare.test.tsx` | 逐字段显示旧值 → 新值，旧值带删除线样式 | `base_rate` 旧值 300、新值 320；旧值元素 class 含 `diff-old`、新值 class 含 `diff-new` | 提案「修改行 单元格级对比，逐字段显示「旧值 → 新值」」/ AC1 |
| 8 | `tests/modified-compare.test.tsx` | 字段为空时显示破折号而不是空白 | 新值为空时渲染「—」而不是空字符串 | 提案「字段为空时显示「—」而不是空白」 |
| 9 | `tests/modified-compare.test.tsx` | 阶梯多出的一侧标「新增档位」 | 阶梯小表格中存在 `data-marker="新增档位"` 的行并显示标记文案 | 提案「阶梯与折扣系数用小表格两列对照…标「新增档位」」/ AC1 |
| 10 | `tests/modified-compare.test.tsx` | alignTiers 按 from 对齐并标出新增档位 | 纯函数输出 `{from:200, oldRate:null, nextRate:300, marker:'新增档位'}` | 提案「阶梯按 from 对齐」 |
| 11 | `tests/modified-compare.test.tsx` | alignDiscounts 一侧缺行时标「删除档位」 | 纯函数输出 `{from:50, oldFactor:0.9, nextFactor:null, marker:'删除档位'}` | 提案「一方缺行时该侧留空并标「新增档位」或「删除档位」」 |
| 12 | `tests/reject-reason.test.tsx` | 未填原因时确认按钮 disabled，填写后可用 | 空文本域时「确认驳回」disabled；填 4 字仍 disabled；填到 5 字后 enabled | 提案「驳回：弹层内必须有原因…未填时确认按钮 disabled」/ AC2 |
| 13 | `tests/reject-reason.test.tsx` | 未填原因直接点击确认时接口零调用 | 点击 disabled 按钮后 `mockState.actions` 长度为 0（接口零调用） | AC2 + 提案「组件测试：…断言确认按钮 disabled 且接口零调用」 |
| 14 | `tests/reject-reason.test.tsx` | 填写 5 字后确认会调用驳回接口 | `actions` 长度 1，type=`reject`，reason=`阶梯档位不一致` | AC2 + 提案「5 字可提交」 |
| 15 | `tests/submitter-view.test.tsx` | 不显示批准与驳回按钮，只显示撤回提交 | 查询「批准」「驳回」「确认批准」「确认驳回」均查不到；「撤回提交」存在 | AC3 + 提案「提交人本人查看时…批准与驳回都不渲染」 |
| 16 | `tests/submitter-view.test.tsx` | 提交人本人视角的按钮区标记为 submitter 模式 | 操作区 `data-action-mode="submitter"`，且有「审批操作由审核人 <审核人姓名> 执行」说明行（姓名来自环境变量） | AC3 |
| 17 | `tests/permission.test.tsx` | 底部无操作按钮并提示无审批权限 | 提示「你当前无审批权限」存在；批准/驳回/撤回提交三个按钮都查不到 | 提案「无 `commission.rule.approve` 的被审批人只能查看」 |
| 18 | `tests/approve-flow.test.tsx` | 未确认前不调用接口 | 点「批准」先弹二次确认；未确认时 `actions` 长度 0；点「取消」后仍为 0 | 提案「批准：二次确认弹窗…确认后才提交」 |
| 19 | `tests/approve-flow.test.tsx` | 确认后调用批准接口，弹窗文案含生效日期 | 弹窗含「批准后将在 2026-12-15 自动生效」；确认后 `actions` 长度 1 且 type=`approve` | 提案「批准确认弹窗必须带生效日期」 |
| 20 | `tests/impact-failure.test.tsx` | 显示可重试提示，批准按钮仍可点击 | 预估失败时显示「预估加载失败，可重试」；「批准」按钮 not disabled 且能打开确认弹窗 | 提案「失败显示「预估加载失败，可重试」但不阻塞审批操作」 |
| 21 | `tests/impact-failure.test.tsx` | 点击重试后重新拉取成功 | 恢复后显示「仅为试算，不产生记录」，错误提示消失 | 提案「影响预估…加载失败可重试」 |
| 22 | `tests/diff-rules.test.ts` | 产出新增 / 删除 / 修改 / 仅调序四类分组 | 新增=`r-005`；删除=`r-004`；修改=`r-001,r-002`；仅调序=`r-003`；合计 5 条 | 提案「`utils/diff-rules.ts` 兜底…这层也接受单测」 |
| 23 | `tests/diff-rules.test.ts` | 修改行带旧值 → 新值，且调序附注只出现在修改行 | `base_rate` 300→320；`r-001` 无调序附注；`r-002` 附注「旧序 2 → 新序 3」 | 提案「字段有变又调了序的，仍算「修改」组，调序信息作为附注显示」 |
| 24 | `tests/diff-rules.test.ts` | 阶梯与折扣系数以嵌套小表格行给出 | 阶梯含「新增档位」；折扣第二行 `{oldFactor:0.95, nextFactor:0.92}` | 提案「阶梯与折扣系数用小表格对比」 |
| 25 | `tests/diff-rules.test.ts` | 分组顺序常量为 新增 → 删除 → 修改 → 仅调序 | 常量数组断言 | 提案分组顺序 |
| 26 | `tests/diff-rules.test.ts` | 两版完全相同时产出空分组 | 相同输入产出 0 条差异 | 提案「先判断「字段值全等但 index 不同」再归入调序组」 |
| 27 | `tests/ac3-submitter-view.test.tsx` | mock 数据里提交人与审核人不是同一个人 | `PENDING_VERSION.submitted_by` 等于 `SUBMITTER`，`reviewer` 等于 `REVIEWER`，两者 id 不相等 | AC3 前提：提交人与审核人必须可区分 |
| 28 | `tests/ac3-submitter-view.test.tsx` | 用提交人登录码进入：只有「撤回提交」 | 当前用户 = 提交人；「撤回提交」存在；批准/驳回/确认批准/确认驳回 `queryByRole` 均为 null；驳回原因输入框与批准弹层都不在 DOM；说明行含审核人姓名 | AC3（正面）|
| 29 | `tests/ac3-submitter-view.test.tsx` | 用审核人登录码进入（非提交人）：批准与驳回存在 | 当前用户 = 审核人；「批准」「驳回」存在；「撤回提交」查不到 | AC3（反面，证明按钮不是永久隐藏）|
| 30 | `tests/ac3-submitter-view.test.tsx` | 用第三审批人登录码进入：非提交人且非本版本审核人，同样能审批 | 其 id 既不是提交人也不是 `reviewer`；「批准」「驳回」存在，「撤回提交」查不到 | AC3（审批权只由「非提交人 + 权限位」决定）|
| 31 | `tests/ac3-submitter-view.test.tsx` | URL 上的 `?viewer=reviewer` 不会切换身份 | 提交人码登录后即使带该参数，当前用户仍是提交人，仍只有「撤回提交」 | 安全要求「身份不来自 URL」 |
| 32 | `tests/ac3-submitter-view.test.tsx` | 三个登录身份下四类差异分区仍完整渲染 | 依次登录三种角色，`[data-diff-section]` 顺序均为 added/removed/modified/reordered | AC1 + AC3（差异视图与身份无关）|
| 33 | `tests/demo-users-env.test.tsx` | 九项环境变量齐全时按配置取值 | `configError` 为空；三个身份与三个登录码逐项等于注入值 | 安全要求「配置只从环境变量读取」 |
| 34 | `tests/demo-users-env.test.tsx` | 缺失任一变量时 `configError` 列出变量名，不提供默认身份 | `readConfigError()` / `configError` 含 `VITE_DEMO_REVIEWER_NAME`；`demoReviewer.name` 为空串 | 安全要求「无默认身份兜底」 |
| 35 | `tests/demo-users-env.test.tsx` | 配置缺失时 App 只渲染配置缺失页 | 页面含「配置缺失」与缺失变量名；登录表单、待审批列表都不在 DOM | 安全要求「配置缺失不渲染业务界面」 |
| 36 | `tests/reordered-purity.test.ts` | 仅调序组每一行字段值与旧版逐字相同，只有顺序变化 | `r-003` 的 `scalarsEqual` 与 `nestedEqual` 均为 true，`order_index` 3→2，且不同时出现在修改组 | AC1「仅调整顺序」的定义（reordered 行不允许夹带改值） |
| 37 | `tests/reordered-purity.test.ts` | 调序行被改值后归入修改组，伪造的 reordered 分类被自检拒绝 | 把 `r-003.base_rate` 改成 260 后：reordered 不含它、modified 含它且附注「旧序 3 → 新序 2」；硬塞进 reordered 时 `assertDiffClassification` 抛错 `/仅调序/` | AC1 + 5.3.1 分类自检 |
| 38 | `tests/login.test.tsx` | 登录码错误时不建立会话 | 提示「登录码无效」；无待审批列表；`sessionStorage` 无 token；`restoreSession()` 为 null | 安全要求「登录码错误即拒绝」 |
| 39 | `tests/login.test.tsx` | 正确登录码建立会话并进入列表 | 列表标题出现；当前用户 = 审核人；`sessionStorage` 有 token | 登录门禁 |
| 40 | `tests/login.test.tsx` | 退出登录清 token 与会话 | 回到登录页；token 为 null；`restoreSession()` 为 null | 登录门禁 |
| 41 | `tests/login.test.tsx` | `mockLogin` 对空码与错误码返回统一错误 | 两次都返回 `{ ok:false, error:'登录码无效' }`，不泄露码信息 | 安全要求「不泄露码的任何信息」 |

真实测试日志见 `logs/` 目录（`npm test` / `npm run typecheck` / `npm run build` / `npm run verify:shots` 的原始输出，末尾带真实 EXIT）。

> `logs/test.log` 里 vitest 的 `RUN` 行原本打印本机工作目录绝对路径，入库时已归一为 `.`（仅此一处，其余输出与文末 EXIT 保持原样），避免仓库出现本机路径。

> matcher 扩展由 `tests/setup.tsx` 直接 import 注册，不放在 `vitest.setup.ts` 的 `setupFiles` 里——
> `setupFiles` 的相对路径在不同工作目录（工程根目录、嵌套的干净 clone）下会解析到工程外的同名文件。
> 这样在任意目录干净 clone 后直接 `npm test` 都能跑通。

## 4. 目录结构

```
src/
  types.ts                  域模型（规则行、版本、差异、影响预估）
  utils/diff-rules.ts       前端 diff 兜底实现（接口只给两版规则表时用）
  utils/format.ts           金额/比例格式化（分 → 元、万分比 → 百分比）
  mock/data.ts              虚构 mock 数据（当前生效版本 v2 / 待审批版本 v3 等）
  mock/api.ts               接口桩（列表、详情、diff、预估、批准/驳回/撤回）
  components/VersionHeader.tsx  版本信息区（规则表、版本号、生效日期、提交人、变更说明）
  components/DiffView.tsx       差异视图主体（四类分组）
  components/DiffGroups.tsx     四类分组内的行渲染（新增/删除/修改/仅调序）
  components/ImpactPanel.tsx    右侧影响预估（三块数字 + 「仅为试算，不产生记录」）
  components/ActionBar.tsx      底部操作（批准二次确认 / 驳回必填原因 / 撤回）
  pages/ApprovalsPage.tsx       /commission/approvals
  pages/ReviewPage.tsx          /commission/rules/versions/:vid/review
  session.tsx                   当前用户上下文（登录会话 → React Context，对接 S2-IAM）
  auth/session.ts               登录码校验、token 与内存会话表（mock 登录）
  pages/LoginPage.tsx           演示登录码登录页
  pages/ConfigErrorPage.tsx     九项环境变量缺失时的「配置缺失」页
  config/demoUsers.ts           演示身份与登录码：只从九个 VITE_DEMO_* 读取，无默认值
  vite-env.d.ts                 Vite 环境变量类型声明（九项）
tests/                       13 个测试文件、41 条用例（tests/env.ts 注入九个 VITE_DEMO_*，setup.tsx 同时注册 jest-dom matcher）
scripts/capture-evidence.mjs   Playwright 真实渲染截图脚本（可选，重出截图用；抓图时同步记录 DOM 断言）
scripts/verify-shots.mjs       离线校验证据链（字节数 + SHA-256 + capture-report 的 DOM 断言，无第三方依赖）
scripts/update-shots-manifest.mjs 重出截图后重算 manifest（同样只用 Node 标准库）
evidence/                     15 张截图（随仓库提交的证据产物）
docs/checks/ac-evidence.log    机器可读 AC 证据日志
docs/checks/ac-evidence.json   同内容的 JSON 版
docs/checks/shots-manifest.json 15 张截图的字节数与 SHA-256 清单
docs/checks/capture-report.json 15 张截图抓图瞬间的 DOM 断言（expected / actual / pass）
logs/                         真实测试日志（含 verify-shots.log）
```

## 5. 关键设计约定

### 5.1 diff 结构约定

后端接口如果直接给结构化 diff，字段名与 `src/types.ts` 的 `DiffResult` 一致：

```json
{
  "added": [ { "id": "...", "name": "...", "base_rate": 320, "tiers": [], "discounts": [], "order_index": 4 } ],
  "removed": [],
  "modified": [
    {
      "id": "r-001",
      "name": "示例招商·标准提成",
      "business_line": "示例业务线 A",
      "fields": [
        { "key": "base_rate", "label": "基础计提比例", "old": 300, "next": 320, "kind": "scalar" },
        { "key": "tiers", "label": "阶梯", "old": null, "next": null, "kind": "tiers",
          "rows": [ { "from": 0, "oldRate": 300, "nextRate": 320, "marker": "" },
                    { "from": 50000000, "oldRate": null, "nextRate": 450, "marker": "新增档位" } ] }
      ],
      "orderNote": "旧序 2 → 新序 3"
    }
  ],
  "reordered": [ { "id": "r-003", "name": "...", "old_index": 3, "new_index": 2 } ]
}
```

如果接口只给两版完整规则表，前端用 `src/utils/diff-rules.ts` 兜底算出同样的结构，页面渲染逻辑不变。

### 5.2 嵌套字段匹配规则

- 阶梯 `tiers`：按 `from` 对齐，一侧缺行时该侧留空并标「新增档位」/「删除档位」。
- 折扣系数 `discounts`：按 `from` 对齐，规则同上。
- 标量字段（名称、业务线、基础计提比例、生效日期）逐字段比较，产出「旧值 → 新值」。
- 字段值为空时统一显示「—」，避免把「未填写」误判为「未改动」。

### 5.3 分组判定顺序

1. 按 `id` 建索引：old 有 new 无 → 删除；new 有 old 无 → 新增。
2. 两侧都有：标量字段有变 **或** 嵌套结构有变 → **修改**（若同时 `order_index` 变了，附注写「旧序 n → 新序 m」）。
3. 字段全等但 `order_index` 不同 → **仅调序**。
4. 渲染顺序固定：新增 → 删除 → 修改 → 仅调序；空组整组不渲染。

### 5.3.1 「仅调序」纯度自检

「仅调序」的定义是**该行全部字段值（标量、阶梯、折扣）与旧版逐字相同，只有顺序变化**；字段有任何差异就必须落到「修改」组，调序信息降级为 `orderNote` 附注。

`src/utils/diff-rules.ts` 在 `diffRules()` 返回前调用 `assertDiffClassification()` 做反向校验：reordered 行若存在字段差异、或顺序其实没变，直接抛错；modified 行若没有任何字段差异也抛错。这样错误分类会在单测与运行时立刻暴露，而不是等到看截图才发现。对应单测见第 3 节第 36–37 条。

### 5.4 影响预估口径

- 总额变化 = 新版本 90 天试算回款 − 旧版本 90 天试算回款，正数绿色带 `+`、负数红色、为零显示「无变化」。
- 受影响业务员数与合同数直接取接口值，前端不做去重统计。
- 加载中显示骨架屏（3 块灰条），失败显示「预估加载失败，可重试」，**不阻塞**审批操作。
- 面板底部固定说明「仅为试算，不产生记录」。

### 5.5 权限与角色判定

| 判定 | 依据 | 行为 |
| --- | --- | --- |
| 有审批权 | `currentUser.permissions` 含 `commission.rule.approve` | 显示「批准」「驳回」 |
| 提交人本人 | `version.submitted_by.id === currentUser.id` | 只显示「撤回」，批准与驳回**不渲染**（AC3）；`reviewer` 字段只用于展示 |
| 无审批权 | 两者都不满足 | 只读，底部无任何操作按钮，提示「你当前无审批权限」 |

三个分支互斥：提交人本人优先于审批权限判定（自己提交的版本不能自己批）。

## 6. 对接点（接口桩 → 真实接口）

依赖 **S2-IAM**（身份、角色与数据范围）与 **S2-WB**（工作台前端框架），按工单要求先用接口桩/mock 先行。

| 前端调用 | 真实接口 | 桩实现 | 说明 |
| --- | --- | --- | --- |
| `fetchApprovalList()` | `GET /api/v1/commission/approvals` | `src/mock/api.ts` | 返回按 `submitted_at` 升序的 `ApprovalListItem[]` |
| `fetchVersion(vid)` | `GET /api/v1/commission/rules/versions/{vid}` | 同上 | 返回 `RuleVersion` |
| `fetchVersionDiff(vid)` | `GET /api/v1/commission/rules/versions/{vid}/diff` | 同上 | 返回 `DiffResult`；若真实接口只给两版规则表，页面自动落到 `utils/diff-rules.ts` 兜底 |
| `fetchImpact(vid, 90)` | `GET /api/v1/commission/rules/versions/{vid}/impact?days=90` | 同上 | 返回 `ImpactEstimate` |
| `approveVersion(vid)` | `POST /api/v1/commission/rules/versions/{vid}/approve` | 同上 | 批准 |
| `rejectVersion(vid, reason)` | `POST /api/v1/commission/rules/versions/{vid}/reject` | 同上 | 驳回，原因 5–500 字 |
| `withdrawVersion(vid)` | `POST /api/v1/commission/rules/versions/{vid}/withdraw` | 同上 | 撤回 |
| 当前用户 | `GET /api/v1/me` | `src/auth/session.ts` + `src/session.tsx` | 真实环境用服务端会话换用户；演示环境用登录码换 token，再查内存会话表 |

替换方式：只改 `src/mock/api.ts` 的函数体与 `src/session.tsx` 的取用户逻辑，页面组件不需要改。

## 7. 数据与保密

- 全部数据为虚构：规则名一律带「示例」前缀，业务线为「示例业务线 A/B/C」，人员为「李哲（提交人）」「王磊（审核人）」「陈可（第三审批人）」「只读演示用户」等，不指向任何真实企业或自然人。
- 演示身份与配置只从环境变量读取（见 2.2），仓库内无账号常量、无密钥；`.env` 本身不入库，只提交 `.env.example` 样例。
- 不含任何真实个人信息、企业信息或客户名称。
- 金额一律以「分」存整数（`base_rate` 为万分比，`from` 为分），只在展示层换算为元。
- 不引入向境外发送数据的第三方 SDK；不连接数据库、缓存或外部服务。

## 8. 证据（截图）

15 张截图是**随仓库提交的证据产物**，不是运行期生成物：离线性由 `npm run verify:shots` 校验（字节数 + SHA-256 + 抓图时记录的 DOM 断言，见 2.1 与 8.1），**AC 判定只依赖这些已提交的静态文件**。它们最初由 `scripts/capture-evidence.mjs` 用 Playwright 驱动真实渲染截取（不是手工拼图）；抓图的同时脚本从真实 DOM 读取该图要证明的状态，写入 `docs/checks/capture-report.json`。`npm run shots` 只是重出截图的便利脚本，需要 Playwright + Chromium，**不属于标准复现链，也不参与任何 AC 的判定**。清单见 `evidence/`：

| 文件 | 画面状态 |
| --- | --- |
| `ac1-diff-added.png` | 「新增」分区：1 条，示例会员·转介绍提成整行浅绿底 + 绿条 + 「新增」标签 |
| `ac1-diff-removed.png` | 「删除」分区：1 条，示例渠道·维保费提成整行浅红底 + 红条 + 「删除」标签，名称带删除线 |
| `ac1-diff-modified.png` | 「修改」分区：2 条，逐字段「旧值 → 新值」，阶梯与折扣系数为小表格，多出的档位标「新增档位」 |
| `ac1-diff-reordered.png` | 「仅调序」分区：1 条（字段值与旧版逐字相同，仅顺序 3→2），紧凑列表显示「旧序 3 → 新序 2」 |
| `ac1-diff-overview.png` | 整页差异视图，四类分区同屏，顺序为 新增 → 删除 → 修改 → 仅调序 |
| `ac2-reject-empty-reason.png` | 驳回弹层，原因文本域为空，「确认驳回」按钮为禁用态 |
| `ac2-reject-four-chars.png` | 驳回弹层，已填 4 个字，「确认驳回」仍为禁用态 |
| `ac2-reject-five-chars.png` | 驳回弹层，已填 5 个字，「确认驳回」变为可点击 |
| `ac3-submitter-view.png` | 用提交人登录码进入的整页：当前用户为提交人，底部只有「撤回提交」，无批准/驳回 |
| `ac3-submitter-action-bar.png` | 提交人本人视角底部操作区特写（说明行 + 「撤回提交」） |
| `ac3-other-approver.png` | 第三个审批人（用第三登录码进入）视角整页：未绑定为本版本审核人，仍显示「批准」「驳回」，无「撤回提交」 |
| `ac3-submitter-sole-action.png` | 提交人视角近景：顶部提交人与审核人是两个不同的人，底部只有「撤回提交」，无驳回原因输入 |
| `extra-reviewer-view.png` | 用审核人登录码进入的整页：版本信息 + 四类差异 + 右侧影响预估 + 批准/驳回 |
| `extra-readonly-view.png` | 提交人打开他人提交的版本：无审批权限视角，底部提示「你当前无审批权限」，无任何按钮 |
| `extra-approvals-list.png` | 待审批列表页，3 行，提交时间升序 |

机器可读的同值日志见 `docs/checks/ac-evidence.log`（字段：AC、状态项、期望值、实测值、证据文件），JSON 版见 `docs/checks/ac-evidence.json`。

### 8.1 证据完整性校验（离线）

证据链分两层校验，两层都在标准五步的第 5 步里，不需要浏览器：

1. **文件层**：`docs/checks/shots-manifest.json` 记录 15 张截图的 `file`、`bytes`、`sha256`，由 Node `crypto` 现场计算写入（非手写）；
2. **内容层**：`docs/checks/capture-report.json` 记录抓图瞬间从真实 DOM 读到的断言，每张图一组 `{name, expected, actual, pass}`，共 15 张、81 条。每条的第一项固定是 `登录身份`（抓图时从 `[data-role="current-user"]` 读到的姓名），证明该图是在对应登录身份下截的；其余断言覆盖该图要证明的状态（例：`ac3-submitter-view.png` → 登录身份=提交人、批准按钮数 0、撤回按钮数 1、审核人=配置里的审核人；`ac2-reject-four-chars.png` → 登录身份=审核人、确认驳回 disabled=true、原因长度 4、错误文案「驳回原因至少 5 个字，当前 4 个字」；`ac1-diff-overview.png` → 四组顺序与条数 1/1/2/1）。

`verify:shots` 同时检查两层，并检查两份清单的文件名一一对应。校验命令与预期输出：

```bash
$ npm run verify:shots
[verify-shots] manifest: docs/checks/shots-manifest.json（15 条）
[verify-shots] report:   docs/checks/capture-report.json（15 条）
[verify-shots] OK      ac1-diff-added.png 9172 字节 sha256=b06333c2a8af… DOM 断言 5 条
…（共 15 行 OK，每行都带 DOM 断言条数）
15/15 evidence files verified（hash + DOM assertions）
EXIT=0
```

重新生成过截图后必须先跑 `npm run shots:manifest` 重算 `bytes` 与 `sha256`，再跑 `npm run verify:shots`；两者顺序反了会按设计报差异（这是校验器工作正常的证据，不是缺陷）。`capture-report.json` 由抓图脚本在截图时同步写出，不需要手工维护。

负向行为（都实测过，恢复后重新返回 0）：

- 改动任意一张截图的 1 个字节 → 打印 `SHA256  <file> 期望 …，实测 …` 并以 **1** 退出；
- 把 `capture-report.json` 里某条断言的 `expected` 改成不一致的值 → 打印 `ASSERT  <file> · <断言名> 期望 …，实测 …，pass=true` 并以 **1** 退出（即使 pass 仍为 true，期望≠实测同样判失败）；
- 删掉 report 里某张图的条目 → 打印 `REPORT  <file> 在 capture-report 中缺少 DOM 断言` 并以 **1** 退出。

原始输出见 `logs/verify-shots.log`。

## 9. 已知边界

- 接口全部是本地 mock，未连真实后端；真实接口就绪后按第 6 节替换即可。
- 影响预估的三个数字是 mock 假数据，前端不做去重统计、不做试算计算，数字以接口返回为准。
- 驳回原因长度限制在 5–500 字，前后端都应校验；当前只有前端校验。
- 未接入消息通知与审批流水的实时推送；批准/驳回后列表页靠重新挂载重新拉取。
