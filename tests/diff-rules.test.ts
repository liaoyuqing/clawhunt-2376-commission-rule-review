import { describe, expect, it } from 'vitest';
import './setup';
import { diffRules, countDiff, DIFF_GROUP_ORDER } from '../src/utils/diff-rules';
import { CURRENT_VERSION, PENDING_VERSION } from '../src/mock/data';
import type { CommissionRule } from '../src/types';

/** 测试 10：utils/diff-rules.ts 兜底实现，给定两版规则产出四类分组，与接口结构一致。 */
describe('diff-rules.ts 兜底实现', () => {
  it('产出新增 / 删除 / 修改 / 仅调序四类分组', () => {
    const d = diffRules(CURRENT_VERSION.rules, PENDING_VERSION.rules);
    expect(d.added.map((r) => r.id)).toEqual(['r-005']);
    expect(d.removed.map((r) => r.id)).toEqual(['r-004']);
    expect(d.modified.map((r) => r.id).sort()).toEqual(['r-001', 'r-002']);
    expect(d.reordered.map((r) => r.id)).toEqual(['r-003']);
    expect(countDiff(d)).toBe(5);
  });

  it('修改行带旧值 → 新值，且调序附注只出现在修改行', () => {
    const d = diffRules(CURRENT_VERSION.rules, PENDING_VERSION.rules);
    const r001 = d.modified.find((r) => r.id === 'r-001');
    expect(r001).toBeTruthy();
    const rate = r001?.fields.find((f) => f.key === 'base_rate');
    expect(rate?.old).toBe(300);
    expect(rate?.next).toBe(320);
    expect(r001?.orderNote).toBeUndefined();

    // r-002 字段有变又调了序 → 归入修改组并带调序附注
    const r002 = d.modified.find((r) => r.id === 'r-002');
    expect(r002?.orderNote).toBe('旧序 2 → 新序 3');
  });

  it('阶梯与折扣系数以嵌套小表格行给出', () => {
    const d = diffRules(CURRENT_VERSION.rules, PENDING_VERSION.rules);
    const r001 = d.modified.find((r) => r.id === 'r-001');
    const tiers = r001?.fields.find((f) => f.key === 'tiers');
    expect(tiers?.kind).toBe('tiers');
    expect((tiers?.rows as { marker: string }[]).some((r) => r.marker === '新增档位')).toBe(true);

    const discounts = r001?.fields.find((f) => f.key === 'discounts');
    expect(discounts?.kind).toBe('discounts');
    expect((discounts?.rows as { oldFactor: number | null; nextFactor: number | null }[])[1]).toEqual({
      from: 10000000,
      oldFactor: 0.95,
      nextFactor: 0.92,
      marker: '',
    });
  });

  it('分组顺序常量为 新增 → 删除 → 修改 → 仅调序', () => {
    expect([...DIFF_GROUP_ORDER]).toEqual(['added', 'removed', 'modified', 'reordered']);
  });

  it('两版完全相同时产出空分组', () => {
    const same: CommissionRule[] = CURRENT_VERSION.rules.map((r) => ({ ...r }));
    const d = diffRules(same, same);
    expect(countDiff(d)).toBe(0);
  });
});
