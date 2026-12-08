import { describe, expect, it, beforeEach } from 'vitest';
import { screen, within } from '@testing-library/react';
import { ApprovalsPage } from '../src/pages/ApprovalsPage';
import { renderWithSession } from './setup';
import { buildApprovalList } from '../src/mock/data';

/** 读取某一行的「提交时间」单元格文本。 */
function submittedAtOf(row: HTMLElement): string {
  const cell = row.querySelector('[data-role="cell-submitted-at"]');
  return cell ? cell.textContent ?? '' : '';
}

/** 测试 1：待审批列表按 submitted_at 升序，最早提交的在第一行。 */
describe('待审批列表页', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('按提交时间升序渲染全部待审批版本', async () => {
    renderWithSession(<ApprovalsPage />);
    const rows = await screen.findAllByRole('row');
    // 表头 1 行 + 数据 3 行
    expect(rows).toHaveLength(4);

    const bodyRows = rows.slice(1);
    const submittedAtCells = bodyRows.map(submittedAtOf);
    const sorted = [...submittedAtCells].sort();
    expect(submittedAtCells).toEqual(sorted);
    // mock 里最早提交的是示例会员服务费规则表 v2
    expect(within(bodyRows[0]).getByRole('cell', { name: 'v2' })).toBeInTheDocument();
    expect(
      within(bodyRows[0]).getByRole('cell', { name: '示例会员服务费规则表' }),
    ).toBeInTheDocument();
  });

  it('列表项带提交人与提交时间，并给出变更条数', async () => {
    const items = buildApprovalList();
    renderWithSession(<ApprovalsPage />);
    const rows = await screen.findAllByRole('row');
    const first = rows[1];
    expect(within(first).getByRole('cell', { name: items[0].version.submitted_by.name })).toBeInTheDocument();
    expect(
      within(first).getByRole('cell', { name: String(items[0].change_count) }),
    ).toBeInTheDocument();
    expect(submittedAtOf(first)).toBe(items[0].version.submitted_at);
  });
});
