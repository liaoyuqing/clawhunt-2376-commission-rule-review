/**
 * 提成规则版本审批域模型。
 *
 * 约定（S2-WB 前端框架对接点）：
 *  - 后端接口若直接给出结构化 diff，字段名与 DiffResult 一致；
 *  - 若只给两版完整规则表，前端用 utils/diff-rules.ts 兜底算出同样的结构。
 *  - 金额一律以「分」存整数（与客户统一技术约定一致）。
 */

/** 阶梯档位：回款金额达到 from（含）时按 rate（万分比）计提。 */
export interface TierStep {
  /** 档位起始金额，单位「分」 */
  from: number;
  /** 计提比例，单位万分比，例如 350 表示 3.50% */
  rate: number;
}

/** 折扣系数。 */
export interface DiscountFactor {
  /** 系数作用区间起点，单位「分」 */
  from: number;
  /** 系数值，例如 0.92 表示 92% */
  factor: number;
}

/** 一条提成规则行。 */
export interface CommissionRule {
  id: string;
  /** 规则名称，例如「标准招商提成」 */
  name: string;
  /** 适用业务线 */
  business_line: string;
  /** 基础计提比例，万分比 */
  base_rate: number;
  /** 阶梯档位 */
  tiers: TierStep[];
  /** 折扣系数 */
  discounts: DiscountFactor[];
  /** 生效日期 */
  effective_date: string;
  /** 规则行在规则表中的顺序 */
  order_index: number;
}

/** 规则表版本。 */
export interface RuleVersion {
  id: string;
  /** 规则表名 */
  table_name: string;
  /** 版本号，形如 v3 */
  version_no: string;
  /** 生效日期 */
  effective_date: string;
  /** 提交人 */
  submitted_by: UserRef;
  /**
   * 提交时指定的审核人（仅用于展示）。
   *
   * 审批权判定只看两件事：版本仍为 pending，且当前用户不是提交人并拥有
   * commission.rule.approve。提交人本人即使有审批权也不能审自己的版本。
   */
  reviewer?: UserRef;
  /** 提交时间（ISO） */
  submitted_at: string;
  /** 变更说明 */
  change_note: string;
  /** 该版本的规则行 */
  rules: CommissionRule[];
  /** 版本状态 */
  status: 'pending' | 'approved' | 'rejected' | 'withdrawn';
}

/** 用户引用。 */
export interface UserRef {
  id: string;
  name: string;
}

/** 当前登录用户。 */
export interface CurrentUser extends UserRef {
  /** 角色列表，用于权限判定 */
  roles: string[];
  /** 权限列表，审批动作需要 commission.rule.approve */
  permissions: string[];
}

/** 阶梯小表格的一行。 */
export interface TierRow {
  /** 档位起点（分），两侧缺失时为 null */
  from: number | null;
  /** 旧版本比例（万分比） */
  oldRate: number | null;
  /** 新版本比例（万分比） */
  nextRate: number | null;
  /** 缺口标记 */
  marker: '' | '新增档位' | '删除档位';
}

/** 折扣小表格的一行。 */
export interface DiscountRow {
  /** 区间起点（分），两侧缺失时为 null */
  from: number | null;
  /** 旧版本系数 */
  oldFactor: number | null;
  /** 新版本系数 */
  nextFactor: number | null;
  /** 缺口标记 */
  marker: '' | '新增档位' | '删除档位';
}

/** 修改行里单个字段的旧值 / 新值。 */
export interface FieldDiff {
  key: string;
  label: string;
  /** 标量字段的旧值；嵌套字段为 null */
  old: string | number | null;
  /** 标量字段的新值；嵌套字段为 null */
  next: string | number | null;
  /** 字段形态：默认 scalar；tiers / discounts 用小表格对比 */
  kind?: 'scalar' | 'tiers' | 'discounts';
  /** 嵌套字段的并排对比行 */
  rows?: TierRow[] | DiscountRow[];
}

/** 修改行。 */
export interface ModifiedRule {
  id: string;
  name: string;
  business_line: string;
  fields: FieldDiff[];
  /** 顺序附注：字段有变又调了序时给出「旧序 n → 新序 m」 */
  orderNote?: string;
}

/** 仅调序行。 */
export interface ReorderedRule {
  id: string;
  name: string;
  business_line: string;
  old_index: number;
  new_index: number;
}

/** 结构化差异。 */
export interface DiffResult {
  added: CommissionRule[];
  removed: CommissionRule[];
  modified: ModifiedRule[];
  reordered: ReorderedRule[];
}

/** 一条回款记录（虚构样本，用于影响预估试算）。 */
export interface Repayment {
  id: string;
  /** 回款时间（ISO 8601，UTC） */
  paidAt: string;
  /** 回款金额，单位「分」 */
  amount: number;
  /** 命中的规则行 id（对应 CommissionRule.id） */
  planId: string;
  /** 记录侧档位标签（按回款金额分档），仅用于分层展示 */
  tier: number;
  /** 业务员 id */
  salespersonId: string;
  /** 合同 id */
  contractId: string;
}

/** 影响预估（最近 N 天回款试算）。 */
export interface ImpactEstimate {
  /** 统计窗口天数 */
  days: number;
  /** 旧版本试算回款总额，单位「分」 */
  old_total_cents: number;
  /** 新版本试算回款总额，单位「分」 */
  new_total_cents: number;
  /** 受影响业务员数 */
  affected_salespersons: number;
  /** 受影响合同数 */
  affected_contracts: number;
  /** 参与试算的回款条数 */
  sample_records: number;
  /** 佣金发生变化的回款条数 */
  changed_records: number;
  /** 降幅最大的档位标签；无降幅时为空串 */
  max_drop_tier: string;
}

/** 待审批列表项。 */
export interface ApprovalListItem {
  version: RuleVersion;
  /** 变更条数（新增 + 删除 + 修改 + 仅调序） */
  change_count: number;
}
