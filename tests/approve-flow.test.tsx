import { describe, expect, it, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReviewPage } from '../src/pages/ReviewPage';
import { renderWithSession } from './setup';
import { mockState, resetMockState } from '../src/mock/api';
import { REVIEWER } from '../src/mock/data';

/** 测试 8：批准点击后先弹确认、未确认不调接口；确认后调用且弹窗含生效日期文本。 */
describe('批准二次确认', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('未确认前不调用接口', async () => {
    const user = userEvent.setup();
    renderWithSession(<ReviewPage />, { user: REVIEWER, route: '/commission/rules/versions/ver-003/review' });

    await user.click(await screen.findByRole('button', { name: '批准' }));
    expect(await screen.findByRole('button', { name: '确认批准' })).toBeInTheDocument();
    expect(mockState.actions).toHaveLength(0);

    await user.click(screen.getByRole('button', { name: '取消' }));
    expect(mockState.actions).toHaveLength(0);
  });

  it('确认后调用批准接口，弹窗文案含生效日期', async () => {
    const user = userEvent.setup();
    renderWithSession(<ReviewPage />, { user: REVIEWER, route: '/commission/rules/versions/ver-003/review' });

    await user.click(await screen.findByRole('button', { name: '批准' }));
    const confirmText = await screen.findByText(/批准后将在 2026-12-15 自动生效/);
    expect(confirmText).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: '确认批准' }));
    await waitFor(() => {
      expect(mockState.actions).toHaveLength(1);
    });
    expect(mockState.actions[0].type).toBe('approve');
  });
});
