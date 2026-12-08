import { describe, expect, it } from 'vitest';
import type { CommissionRule } from '../src/types';
import { simulateImpact } from '../src/lib/impact';
import { REPAYMENTS } from '../src/mock/repayments';
import { CURRENT_VERSION, IMPACT, PENDING_VERSION } from '../src/mock/data';

/** 一条构造用规则行，只关心计佣公式。 */
function rule(id: string, base_rate: number, from = '2026-01-01'): CommissionRule {
  return {
    id,
    name: '示例规则 ' + id,
    business_line: '示例业务线 A',
    base_rate,
    tiers: [{ from: 0, rate: base_rate }],
    discounts: [{ from: 0, factor: 1 }],
    effective_date: from,
    order_index: 1,
  };
}

describe('影响预估逐条模拟', () => {
  it('固定样本下 changedTotal 与手算值一致', () => {
    // 手算：1,000,000 分 × 300/10000 = 30,000 分；1,000,000 分 × 320/10000 = 32,000 分
    // 单条差额 = 32,000 − 30,000 = 2,000 分；两条共 2 条 × 2,000 = 4,000 分。
    const oldRules = [rule('x-1', 300)];
    const nextRules = [rule('x-1', 320)];
    const records = [
      { id: 'a', paidAt: '2026-10-10T04:00:00Z', amount: 1000000, planId: 'x-1', tier: 2, salespersonId: 's-01', contractId: 'c-001' },
      { id: 'b', paidAt: '2026-10-20T04:00:00Z', amount: 1000000, planId: 'x-1', tier: 2, salespersonId: 's-02', contractId: 'c-002' },
    ];
    const sim = simulateImpact(oldRules, nextRules, records);

    expect(sim.oldTotal).toBe(60000);
    expect(sim.newTotal).toBe(64000);
    expect(sim.changedTotal).toBe(4000);
    expect(sim.affectedCount).toBe(2);
    expect(sim.affectedSalespersons).toBe(2);
    expect(sim.affectedContracts).toBe(2);
  });

  it('同一份 300 条样本两次模拟结果完全一致（确定性）', () => {
    const first = simulateImpact(CURRENT_VERSION.rules, PENDING_VERSION.rules, REPAYMENTS);
    const second = simulateImpact(CURRENT_VERSION.rules, PENDING_VERSION.rules, REPAYMENTS);

    expect(REPAYMENTS).toHaveLength(300);
    expect(second).toEqual(first);
    expect(IMPACT.sample_records).toBe(300);
    expect(IMPACT.old_total_cents).toBe(first.oldTotal);
    expect(IMPACT.new_total_cents).toBe(first.newTotal);
  });

  it('目标规则行改回原值后受影响条数随之下降', () => {
    const baseline = simulateImpact(CURRENT_VERSION.rules, PENDING_VERSION.rules, REPAYMENTS);
    // 把新版本的「示例招商·标准提成」改回旧版本的计佣参数（只改这一行）
    const original = CURRENT_VERSION.rules[0];
    const reverted = PENDING_VERSION.rules.map((item) =>
      item.id === original.id
        ? { ...item, base_rate: original.base_rate, tiers: original.tiers, discounts: original.discounts }
        : item,
    );
    const changed = simulateImpact(CURRENT_VERSION.rules, reverted, REPAYMENTS);

    expect(baseline.affectedCount).toBeGreaterThan(0);
    expect(changed.affectedCount).toBeLessThan(baseline.affectedCount);
    expect(changed.changedTotal).not.toBe(baseline.changedTotal);
  });
});
