import { describe, expect, it } from 'vitest';
import { render } from '@testing-library/react';
import { DiffView } from '../src/components/DiffView';
import { buildMainDiff } from '../src/mock/data';
import { alignDiscounts, alignTiers, diffRules } from '../src/utils/diff-rules';
import type { CommissionRule } from '../src/types';

const diff = buildMainDiff();

/** 测试 3：修改行字段对比，旧值带删除线样式类、新值为接口新值；空值显示破折号。 */
describe('修改行单元格级对比', () => {
  it('逐字段显示旧值 → 新值，旧值带删除线样式', () => {
    render(<DiffView diff={diff} />);
    const field = document.querySelector('[data-field="base_rate"]');
    expect(field).not.toBeNull();
    const oldEl = field?.querySelector('[data-role="old"]');
    const newEl = field?.querySelector('[data-role="new"]');
    expect(oldEl?.textContent).toBe('300');
    expect(newEl?.textContent).toBe('320');
    expect(oldEl?.className).toContain('diff-old');
    expect(newEl?.className).toContain('diff-new');
  });

  it('字段为空时显示破折号而不是空白', () => {
    const oldRule: CommissionRule = {
      id: 'x-1',
      name: '示例空值行',
      business_line: '示例业务线 Z',
      base_rate: 100,
      tiers: [],
      discounts: [],
      effective_date: '2026-08-01',
      order_index: 1,
    };
    const nextRule: CommissionRule = { ...oldRule, effective_date: '' };
    const d = diffRules([oldRule], [nextRule]);
    expect(d.modified[0].fields[0].old).toBe('2026-08-01');
    expect(d.modified[0].fields[0].next).toBe('');

    const { container } = render(<DiffView diff={d} />);
    const oldEl = container.querySelector('[data-field="effective_date"] [data-role="old"]');
    const newEl = container.querySelector('[data-field="effective_date"] [data-role="new"]');
    expect(newEl?.textContent).toBe('—');
    expect(oldEl?.textContent).toBe('2026-08-01');
  });
});

/** 测试 4：阶梯对比小表格，旧版 3 档新版 4 档时，多出的一侧标「新增档位」。 */
describe('阶梯与折扣系数小表格', () => {
  it('阶梯多出的一侧标「新增档位」', () => {
    render(<DiffView diff={diff} />);
    const table = document.querySelector('[data-mini-table="tiers"]');
    expect(table).not.toBeNull();
    const addedRow = Array.from(table?.querySelectorAll('tr') ?? []).find(
      (tr) => tr.getAttribute('data-marker') === '新增档位',
    );
    expect(addedRow).toBeTruthy();
    expect(addedRow?.querySelector('.diff-marker')?.textContent).toBe('新增档位');
  });

  it('alignTiers 按 from 对齐并标出新增档位', () => {
    const rows = alignTiers(
      [
        { from: 0, rate: 100 },
        { from: 100, rate: 200 },
      ],
      [
        { from: 0, rate: 100 },
        { from: 100, rate: 250 },
        { from: 200, rate: 300 },
      ],
    );
    expect(rows).toHaveLength(3);
    expect(rows[2]).toEqual({ from: 200, oldRate: null, nextRate: 300, marker: '新增档位' });
  });

  it('alignDiscounts 一侧缺行时标「删除档位」', () => {
    const rows = alignDiscounts(
      [
        { from: 0, factor: 1 },
        { from: 50, factor: 0.9 },
      ],
      [{ from: 0, factor: 1 }],
    );
    expect(rows[1]).toEqual({ from: 50, oldFactor: 0.9, nextFactor: null, marker: '删除档位' });
  });
});
