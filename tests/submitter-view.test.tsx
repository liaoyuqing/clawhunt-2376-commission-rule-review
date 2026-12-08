import { describe, expect, it, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { ReviewPage } from '../src/pages/ReviewPage';
import { renderWithSession } from './setup';
import { resetMockState } from '../src/mock/api';
import { SUBMITTER } from '../src/mock/data';

/** 测试 6（AC3）：提交人本人视角，批准与驳回均查不到，撤回存在。 */
describe('提交人本人视角（AC3）', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('不显示批准与驳回按钮，只显示撤回', async () => {
    renderWithSession(<ReviewPage />, {
      user: SUBMITTER,
      route: '/commission/rules/versions/ver-003/review',
    });

    await screen.findByRole('button', { name: '撤回' });
    expect(screen.queryByRole('button', { name: '批准' })).toBeNull();
    expect(screen.queryByRole('button', { name: '驳回' })).toBeNull();
    expect(screen.queryByRole('button', { name: '确认批准' })).toBeNull();
    expect(screen.queryByRole('button', { name: '确认驳回' })).toBeNull();
    expect(screen.getByRole('button', { name: '撤回' })).toBeInTheDocument();
  });

  it('提交人本人视角的按钮区标记为 submitter 模式', async () => {
    renderWithSession(<ReviewPage />, {
      user: SUBMITTER,
      route: '/commission/rules/versions/ver-003/review',
    });
    const bar = await screen.findByRole('button', { name: '撤回' });
    const actionBar = bar.closest('[data-role="action-bar"]');
    expect(actionBar?.getAttribute('data-action-mode')).toBe('submitter');
  });
});
