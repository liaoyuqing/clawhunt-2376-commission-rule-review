import type { CommissionRule, ImpactEstimate, Repayment } from '../types';

/**
 * 影响预估试算：把最近 N 天的回款样本，分别按旧版本与新版本的规则行逐条计佣，
 * 再汇总差额。所有数字都由规则模型算出来，本模块不写死任何结果值。
 *
 * 计佣公式（金额单位「分」，比例单位「万分比」）：
 *   1. 档位比例：取 from ≤ 回款金额 的最大档位，其 rate；无命中档位时用规则行的 base_rate；
 *   2. 折扣系数：取 from ≤ 回款金额 的最大折扣系数，无命中时为 1；
 *   3. 佣金 = round(金额 × 比例 ÷ 10000 × 折扣系数)。
 *
 * 两个口径的区别（刻意写清，避免把「试算」误解成「历史重算」）：
 *   - 旧佣金：按 paidAt 当时生效的规则行计算（规则行的 effective_date ≤ 回款日期才参与），
 *     即真实发生过的口径；
 *   - 新佣金：反事实试算——若同一批回款按新版本规则计佣。因此新版本不按 effective_date
 *     过滤（新版本通常在未来生效，若按日期过滤则全部不生效、预估恒为 0）。
 */

const WAN = 10000;

/** 取档位比例（万分比）。 */
function rateFor(rule: CommissionRule, amount: number): number {
  let rate = rule.base_rate;
  let matched = -1;
  for (const step of rule.tiers) {
    if (amount >= step.from && step.from >= matched) {
      matched = step.from;
      rate = step.rate;
    }
  }
  return rate;
}

/** 取折扣系数。 */
function factorFor(rule: CommissionRule, amount: number): number {
  let factor = 1;
  let matched = -1;
  for (const step of rule.discounts) {
    if (amount >= step.from && step.from >= matched) {
      matched = step.from;
      factor = step.factor;
    }
  }
  return factor;
}

/** 单条回款的佣金（分）。 */
export function commissionCents(rule: CommissionRule, amount: number): number {
  return Math.round((amount * rateFor(rule, amount) * factorFor(rule, amount)) / WAN);
}

/** 某版本里「对这条回款当时生效」的规则行；找不到返回 null。 */
function ruleInEffect(
  rules: CommissionRule[],
  planId: string,
  paidAt: string,
): CommissionRule | null {
  const day = paidAt.slice(0, 10);
  let picked: CommissionRule | null = null;
  for (const rule of rules) {
    if (rule.id !== planId) continue;
    if (rule.effective_date > day) continue;
    if (!picked || rule.effective_date > picked.effective_date) picked = rule;
  }
  return picked;
}

/** 某版本里同 id 的规则行（反事实试算不做生效日过滤）。 */
function ruleAny(rules: CommissionRule[], planId: string): CommissionRule | null {
  return rules.find((rule) => rule.id === planId) ?? null;
}

export interface ImpactSimulation {
  /** 旧规则计佣合计（分） */
  oldTotal: number;
  /** 新规则计佣合计（分） */
  newTotal: number;
  /** 总变化（分）= newTotal − oldTotal，负数表示下降 */
  changedTotal: number;
  /** 佣金发生变化的回款条数 */
  affectedCount: number;
  /** 受影响的业务员数 */
  affectedSalespersons: number;
  /** 受影响的合同数 */
  affectedContracts: number;
  /** 按记录档位聚合的变化额（分） */
  byTier: Array<{ tier: number; delta: number }>;
  /** 降幅最大的档位标签；没有降幅时为空串 */
  maxDropTier: string;
  /** 参与试算的回款条数 */
  sampleRecords: number;
}

/** 逐条模拟旧/新规则下的佣金，返回汇总结果。 */
export function simulateImpact(
  oldRules: CommissionRule[],
  newRules: CommissionRule[],
  records: Repayment[],
): ImpactSimulation {
  let oldTotal = 0;
  let newTotal = 0;
  let affectedCount = 0;
  const salespersons = new Set<string>();
  const contracts = new Set<string>();
  const tierDelta = new Map<number, number>();

  for (const record of records) {
    const oldRule = ruleInEffect(oldRules, record.planId, record.paidAt);
    const newRule = ruleAny(newRules, record.planId);
    const oldCommission = oldRule ? commissionCents(oldRule, record.amount) : 0;
    const newCommission = newRule ? commissionCents(newRule, record.amount) : 0;

    oldTotal += oldCommission;
    newTotal += newCommission;

    const delta = newCommission - oldCommission;
    if (delta !== 0) {
      affectedCount += 1;
      salespersons.add(record.salespersonId);
      contracts.add(record.contractId);
      tierDelta.set(record.tier, (tierDelta.get(record.tier) ?? 0) + delta);
    }
  }

  const byTier = Array.from(tierDelta.entries())
    .map(([tier, delta]) => ({ tier, delta }))
    .sort((a, b) => a.tier - b.tier);

  let maxDropTier = '';
  let worst = 0;
  for (const item of byTier) {
    if (item.delta < worst) {
      worst = item.delta;
      maxDropTier = '档位 ' + item.tier;
    }
  }

  return {
    oldTotal,
    newTotal,
    changedTotal: newTotal - oldTotal,
    affectedCount,
    affectedSalespersons: salespersons.size,
    affectedContracts: contracts.size,
    byTier,
    maxDropTier,
    sampleRecords: records.length,
  };
}

/** 把模拟结果转成面板使用的字段结构。 */
export function toImpactEstimate(sim: ImpactSimulation, days: number): ImpactEstimate {
  return {
    days,
    old_total_cents: sim.oldTotal,
    new_total_cents: sim.newTotal,
    affected_salespersons: sim.affectedSalespersons,
    affected_contracts: sim.affectedContracts,
    sample_records: sim.sampleRecords,
    changed_records: sim.affectedCount,
    max_drop_tier: sim.maxDropTier,
  };
}
