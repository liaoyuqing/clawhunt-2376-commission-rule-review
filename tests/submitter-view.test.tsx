import { describe, expect, it, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { ReviewPage } from '../src/pages/ReviewPage';
import { renderWithSession } from './setup';
import { resetMockState } from '../src/mock/api';
import { SUBMITTER } from '../src/mock/data';

/** 测试 6（AC3）：提交人本人视角，批准与驳回均查不到，撤回提交存在。 */
describe('提交人本人视角（AC3）', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('不显示批准与驳回按钮，只显示撤回提交', async () => {
    renderWithSession(<ReviewPage />, {
      user: SUBMITTER,
      route: '/commission/rules/versions/ver-003/review',
    });

    await screen.findByRole('button', { name: '撤回提交' });
    expect(screen.queryByRole('button', { name: '批准' })).toBeNull();
    expect(screen.queryByRole('button', { name: '驳回' })).toBeNull();
    expect(screen.queryByRole('button', { name: '确认批准' })).toBeNull();
    expect(screen.queryByRole('button', { name: '确认驳回' })).toBeNull();
    expect(screen.getByRole('button', { name: '撤回提交' })).toBeInTheDocument();
  });

  it('提交人本人视角的按钮区标记为 submitter 模式，并说明审批由审核人执行', async () => {
    renderWithSession(<ReviewPage />, {
      user: SUBMITTER,
      route: '/commission/rules/versions/ver-003/review',
    });
    const bar = await screen.findByRole('button', { name: '撤回提交' });
    const actionBar = bar.closest('[data-role="action-bar"]');
    expect(actionBar?.getAttribute('data-action-mode')).toBe('submitter');
    expect(await screen.findByText(/你是本单提交人，审批操作由审核人 王磊 执行/)).toBeInTheDocument();
  });
});
