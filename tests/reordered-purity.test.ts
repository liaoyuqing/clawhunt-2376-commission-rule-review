import { describe, expect, it } from 'vitest';
import './setup';
import {
  assertDiffClassification,
  diffRules,
  nestedEqual,
  scalarsEqual,
} from '../src/utils/diff-rules';
import { CURRENT_VERSION, PENDING_VERSION } from '../src/mock/data';
import type { CommissionRule, DiffResult } from '../src/types';

/**
 * 「仅调序」分组的纯度约束：
 *   reordered 组里的每一行，所有字段值（含阶梯、折扣）必须与旧版逐字相同，
 *   只有 order_index 变化；字段有任何差异就必须落到「修改」组。
 * 这两条用例同时守住数据与分类逻辑，防止截图里再出现「调序行夹带改值」。
 */
describe('仅调序分组的纯度', () => {
  it('真实 mock 两版：reordered 每一行字段全等，只有顺序变化', () => {
    const d = diffRules(CURRENT_VERSION.rules, PENDING_VERSION.rules);
    expect(d.reordered.length).toBeGreaterThan(0);

    for (const row of d.reordered) {
      const oldRule = CURRENT_VERSION.rules.find((r) => r.id === row.id);
      const nextRule = PENDING_VERSION.rules.find((r) => r.id === row.id);
      expect(oldRule).toBeTruthy();
      expect(nextRule).toBeTruthy();
      if (!oldRule || !nextRule) continue;

      // 逐字相同：标量字段 + 阶梯 + 折扣全部一致
      expect(scalarsEqual(oldRule, nextRule)).toBe(true);
      expect(nestedEqual(oldRule, nextRule)).toBe(true);
      // 唯一的差异是顺序
      expect(oldRule.order_index).not.toBe(nextRule.order_index);
      // 同一条规则不可能同时出现在「修改」组
      expect(d.modified.some((m) => m.id === row.id)).toBe(false);
    }

    // 已知的调序行（示例渠道·联合拓展提成）逐字段对照，值完全没动
    const r003old = CURRENT_VERSION.rules.find((r) => r.id === 'r-003') as CommissionRule;
    const r003new = PENDING_VERSION.rules.find((r) => r.id === 'r-003') as CommissionRule;
    expect(r003new.base_rate).toBe(r003old.base_rate);
    expect(r003new.tiers).toEqual(r003old.tiers);
    expect(r003new.discounts).toEqual(r003old.discounts);
    expect(r003new.effective_date).toBe(r003old.effective_date);
    expect(r003old.order_index).toBe(3);
    expect(r003new.order_index).toBe(2);
  });

  it('调序行被改值后归入修改组，伪造的 reordered 分类会被自检拒绝', () => {
    // 构造污染数据：把 r-003 的基础计提比例从 200 改成 260，顺序仍从 3 变 2
    const polluted: CommissionRule[] = PENDING_VERSION.rules.map((r) =>
      r.id === 'r-003' ? { ...r, base_rate: 260 } : { ...r },
    );
    const d = diffRules(CURRENT_VERSION.rules, polluted);

    // 有字段差异 → 必须落在「修改」组，而不是「仅调序」
    expect(d.reordered.some((r) => r.id === 'r-003')).toBe(false);
    const changed = d.modified.find((r) => r.id === 'r-003');
    expect(changed).toBeTruthy();
    // 调序信息降级为附注
    expect(changed?.orderNote).toBe('旧序 3 → 新序 2');
    expect(changed?.fields.some((f) => f.key === 'base_rate' && f.old === 200 && f.next === 260)).toBe(true);

    // 反向校验：如果有人把这条改值行硬塞进 reordered，assertDiffClassification 必须抛错
    const forged: DiffResult = {
      added: [],
      removed: [],
      modified: [],
      reordered: [{ id: 'r-003', name: '示例渠道·联合拓展提成', business_line: '示例业务线 B', old_index: 3, new_index: 2 }],
    };
    expect(() => assertDiffClassification(CURRENT_VERSION.rules, polluted, forged)).toThrow(/仅调序/);
  });
});
