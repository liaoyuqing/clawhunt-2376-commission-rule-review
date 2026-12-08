import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DiffView } from '../src/components/DiffView';
import { buildMainDiff } from '../src/mock/data';

const diff = buildMainDiff();

/** 测试 2：差异四组渲染顺序为新增→删除→修改→仅调序；空组不渲染。 */
describe('差异分组', () => {
  it('按 新增 → 删除 → 修改 → 仅调序 的顺序渲染四个分组', () => {
    render(<DiffView diff={diff} />);
    const sections = Array.from(document.querySelectorAll('[data-diff-section]'));
    expect(sections.map((s) => s.getAttribute('data-diff-section'))).toEqual([
      'added',
      'removed',
      'modified',
      'reordered',
    ]);
  });

  it('每组显示条数徽标，空组整组不渲染', () => {
    const { container, rerender } = render(<DiffView diff={diff} />);
    const counts = Array.from(container.querySelectorAll('[data-role="group-count"]')).map(
      (el) => el.textContent,
    );
    expect(counts).toEqual(['1 条', '1 条', '2 条', '1 条']);

    // 只有新增与修改时，删除组与仅调序组都不渲染
    rerender(<DiffView diff={{ ...diff, removed: [], reordered: [] }} />);
    const sections = Array.from(document.querySelectorAll('[data-diff-section]'));
    expect(sections.map((s) => s.getAttribute('data-diff-section'))).toEqual([
      'added',
      'modified',
    ]);
    expect(screen.queryByText('0 条')).toBeNull();
  });

  it('新增行浅绿底、删除行浅红底并带标签', () => {
    render(<DiffView diff={diff} />);
    const added = document.querySelector('[data-diff-group="added"]');
    const removed = document.querySelector('[data-diff-group="removed"]');
    expect(added?.className).toContain('diff-row-added');
    expect(removed?.className).toContain('diff-row-removed');
    expect(added?.querySelector('.diff-tag-added')?.textContent).toBe('新增');
    expect(removed?.querySelector('.diff-tag-removed')?.textContent).toBe('删除');
    expect(removed?.querySelector('.diff-name-strike')).not.toBeNull();
  });

  it('仅调序分组显示 旧序 → 新序', () => {
    render(<DiffView diff={diff} />);
    const order = document.querySelector('[data-diff-group="reordered"] [data-role="order"]');
    expect(order?.textContent).toBe('旧序 3 → 新序 2');
  });
});
