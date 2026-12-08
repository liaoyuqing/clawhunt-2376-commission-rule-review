import type {
  ApprovalListItem,
  CommissionRule,
  CurrentUser,
  DiffResult,
  ImpactEstimate,
  RuleVersion,
} from '../types';
import { countDiff, diffRules } from '../utils/diff-rules';
import { demoOther, demoReviewer, demoSubmitter } from '../config/demoUsers';

/**
 * 全部为虚构测试数据：不含任何真实企业、人员或客户信息。
 * 业务线/规则名统一使用「示例」字样，避免与真实组织重名。
 */

/** 当前生效版本 v2 的规则行。 */
const OLD_RULES: CommissionRule[] = [
  {
    id: 'r-001',
    name: '示例招商·标准提成',
    business_line: '示例业务线 A',
    base_rate: 300,
    tiers: [
      { from: 0, rate: 300 },
      { from: 5000000, rate: 350 },
      { from: 20000000, rate: 400 },
    ],
    discounts: [
      { from: 0, factor: 1 },
      { from: 10000000, factor: 0.95 },
    ],
    effective_date: '2026-08-01',
    order_index: 1,
  },
  {
    id: 'r-002',
    name: '示例招商·老客续约提成',
    business_line: '示例业务线 A',
    base_rate: 250,
    tiers: [
      { from: 0, rate: 250 },
      { from: 8000000, rate: 280 },
    ],
    discounts: [{ from: 0, factor: 1 }],
    effective_date: '2026-08-01',
    order_index: 2,
  },
  {
    id: 'r-003',
    name: '示例渠道·联合拓展提成',
    business_line: '示例业务线 B',
    base_rate: 200,
    tiers: [
      { from: 0, rate: 200 },
      { from: 3000000, rate: 230 },
    ],
    discounts: [{ from: 0, factor: 1 }],
    effective_date: '2026-08-01',
    order_index: 3,
  },
  {
    id: 'r-004',
    name: '示例渠道·维保费提成',
    business_line: '示例业务线 B',
    base_rate: 180,
    tiers: [
      { from: 0, rate: 180 },
      { from: 2000000, rate: 210 },
    ],
    discounts: [{ from: 0, factor: 1 }],
    effective_date: '2026-08-01',
    order_index: 4,
  },
];

/** 待审批版本 v3 的规则行：含新增、删除、修改、仅调序四类差异。 */
const NEW_RULES: CommissionRule[] = [
  {
    // 修改行：基础计提比例 + 阶梯档位 + 折扣系数都变了
    id: 'r-001',
    name: '示例招商·标准提成',
    business_line: '示例业务线 A',
    base_rate: 320,
    tiers: [
      { from: 0, rate: 320 },
      { from: 5000000, rate: 360 },
      { from: 20000000, rate: 400 },
      { from: 50000000, rate: 450 },
    ],
    discounts: [
      { from: 0, factor: 1 },
      { from: 10000000, factor: 0.92 },
    ],
    effective_date: '2026-12-15',
    order_index: 1,
  },
  {
    // 仅调序行：字段全等，只是顺序从 3 挪到 2
    id: 'r-003',
    name: '示例渠道·联合拓展提成',
    business_line: '示例业务线 B',
    base_rate: 200,
    tiers: [
      { from: 0, rate: 200 },
      { from: 3000000, rate: 230 },
    ],
    discounts: [{ from: 0, factor: 1 }],
    effective_date: '2026-08-01',
    order_index: 2,
  },
  {
    // 修改行：字段有变又调了序，仍归入「修改」组，调序作附注
    id: 'r-002',
    name: '示例招商·老客续约提成',
    business_line: '示例业务线 A',
    base_rate: 260,
    tiers: [
      { from: 0, rate: 260 },
      { from: 8000000, rate: 290 },
    ],
    discounts: [{ from: 0, factor: 1 }],
    effective_date: '2026-12-15',
    order_index: 3,
  },
  {
    // 新增行
    id: 'r-005',
    name: '示例会员·转介绍提成',
    business_line: '示例业务线 C',
    base_rate: 220,
    tiers: [
      { from: 0, rate: 220 },
      { from: 1500000, rate: 260 },
    ],
    discounts: [{ from: 0, factor: 1 }],
    effective_date: '2026-12-15',
    order_index: 4,
  },
];

/** v3 不再包含 r-004（示例渠道·维保费提成），它构成删除差异。 */

/** 当前生效版本 v2。 */
export const CURRENT_VERSION: RuleVersion = {
  id: 'ver-002',
  table_name: '示例招商提成规则表',
  version_no: 'v2',
  effective_date: '2026-08-01',
  submitted_by: { id: 'u-101', name: '示例提交员甲' },
  submitted_at: '2026-07-20T02:10:00Z',
  change_note: '示例变更说明：v2 统一了示例业务线 B 的基础计提比例。',
  rules: OLD_RULES,
  status: 'approved',
};

/** 待审批版本 v3（含四类差异）。 */
export const PENDING_VERSION: RuleVersion = {
  id: 'ver-003',
  table_name: '示例招商提成规则表',
  version_no: 'v3',
  effective_date: '2026-12-15',
  submitted_by: { id: demoSubmitter.id, name: demoSubmitter.name },
  reviewer: { id: demoReviewer.id, name: demoReviewer.name },
  submitted_at: '2026-11-28T06:30:00Z',
  change_note:
    '示例变更说明：v3 上调标准提成与续约提成的计提比例，阶梯新增 5000 万元档，折扣系数由 95% 调整为 92%；删除维保费提成，新增转介绍提成；联合拓展提成顺序前移。',
  rules: NEW_RULES,
  status: 'pending',
};

/** 第二条待审批版本（用于列表排序验证）。 */
const PENDING_VERSION_B: RuleVersion = {
  id: 'ver-004',
  table_name: '示例渠道服务费规则表',
  version_no: 'v5',
  effective_date: '2026-12-20',
  submitted_by: { id: 'u-102', name: '示例提交员乙' },
  reviewer: { id: demoReviewer.id, name: demoReviewer.name },
  submitted_at: '2026-11-25T09:05:00Z',
  change_note: '示例变更说明：v5 调整示例渠道服务费的计费区间。',
  rules: [
    {
      id: 'c-001',
      name: '示例渠道服务费',
      business_line: '示例业务线 B',
      base_rate: 150,
      tiers: [{ from: 0, rate: 150 }],
      discounts: [{ from: 0, factor: 1 }],
      effective_date: '2026-12-20',
      order_index: 1,
    },
  ],
  status: 'pending',
};

/** 第三条待审批版本（提交时间最早，用于验证升序）。 */
const PENDING_VERSION_C: RuleVersion = {
  id: 'ver-005',
  table_name: '示例会员服务费规则表',
  version_no: 'v2',
  effective_date: '2026-12-18',
  submitted_by: { id: 'u-103', name: '示例提交员丙' },
  reviewer: { id: demoReviewer.id, name: demoReviewer.name },
  submitted_at: '2026-11-20T03:40:00Z',
  change_note: '示例变更说明：v2 新增示例会员服务费区间。',
  rules: [
    {
      id: 'm-001',
      name: '示例会员服务费',
      business_line: '示例业务线 C',
      base_rate: 120,
      tiers: [{ from: 0, rate: 120 }],
      discounts: [{ from: 0, factor: 1 }],
      effective_date: '2026-12-18',
      order_index: 1,
    },
  ],
  status: 'pending',
};

/** 待审批版本清单（未排序）。 */
export const PENDING_VERSIONS: RuleVersion[] = [
  PENDING_VERSION,
  PENDING_VERSION_B,
  PENDING_VERSION_C,
];

/*
 * 登录身份全部来自环境变量（src/config/demoUsers.ts 读取 VITE_DEMO_*），
 * 本文件不再出现任何硬编码的用户 id / 姓名。
 */

/** 本单审核人（默认登录身份，有 commission.rule.approve）。 */
export const REVIEWER: CurrentUser = {
  id: demoReviewer.id,
  name: demoReviewer.name,
  roles: ['commission_reviewer'],
  permissions: ['commission.rule.view', 'commission.rule.approve'],
};

/** 本单提交人本人（无审批权，只有提交/查看权）。 */
export const SUBMITTER: CurrentUser = {
  id: demoSubmitter.id,
  name: demoSubmitter.name,
  roles: ['commission_editor'],
  permissions: ['commission.rule.view', 'commission.rule.submit'],
};

/** 第三个审批人：既非提交人也非审核人，用来演示「非提交人即可审批」。 */
export const OTHER_APPROVER: CurrentUser = {
  id: demoOther.id,
  name: demoOther.name,
  roles: ['commission_reviewer'],
  permissions: ['commission.rule.view', 'commission.rule.approve'],
};

/** 有查看权但无审批权（身份由审核人派生，避免再引入一个硬编码账号）。 */
export const VIEW_ONLY: CurrentUser = {
  id: demoReviewer.id + '-readonly',
  name: '只读演示用户',
  roles: ['commission_viewer'],
  permissions: ['commission.rule.view'],
};

/**
 * 按页面查询参数取当前登录取景（mock 专用）。
 *
 * - ?viewer=submitter → 本单提交人李哲本人
 * - ?viewer=other     → 第三个审批人陈可（非提交人、非审核人）
 * - ?viewer=viewer    → 有查看权、无审批权的只读用户
 * - 缺省 / 其他       → 审核人王磊（本单默认登录身份）
 *
 * 兼容旧参数名 ?as=：两者等价，便于早期截图继续可复现。
 */
export function viewerOf(search: string): CurrentUser {
  const raw = search.startsWith('?') ? search.slice(1) : search;
  const params = new URLSearchParams(raw);
  const viewer = params.get('viewer') ?? params.get('as');
  if (viewer === 'submitter') return SUBMITTER;
  if (viewer === 'other') return OTHER_APPROVER;
  if (viewer === 'viewer') return VIEW_ONLY;
  return REVIEWER;
}

/** 待审批列表项（按提交时间升序）。 */
export function buildApprovalList(): ApprovalListItem[] {
  return PENDING_VERSIONS.map((version) => {
    const baseRules = version.id === PENDING_VERSION.id ? CURRENT_VERSION.rules : [];
    const diff = diffRules(baseRules, version.rules);
    return { version, change_count: countDiff(diff) };
  }).sort((a, b) => a.version.submitted_at.localeCompare(b.version.submitted_at));
}

/** 待审批版本 v3 与当前生效版本 v2 的差异。 */
export function buildMainDiff(): DiffResult {
  return diffRules(CURRENT_VERSION.rules, PENDING_VERSION.rules);
}

/** 影响预估（虚构试算数据，单位「分」）。 */
export const IMPACT: ImpactEstimate = {
  days: 90,
  old_total_cents: 128456000,
  new_total_cents: 135120400,
  affected_salespersons: 42,
  affected_contracts: 317,
};

/** 影响预估失败时使用的结构骨架（仅用于失败态渲染）。 */
export const IMPACT_LOADING_SHAPE = { days: 90 };
