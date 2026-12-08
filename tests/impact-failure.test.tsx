import { describe, expect, it, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReviewPage } from '../src/pages/ReviewPage';
import { renderWithSession } from './setup';
import { mockState, resetMockState } from '../src/mock/api';
import { REVIEWER } from '../src/mock/data';

/** 测试 9：影响预估加载失败时显示可重试提示且审批按钮仍可用。 */
describe('影响预估失败', () => {
  beforeEach(() => {
    resetMockState();
    mockState.impactShouldFail = true;
  });

  it('显示可重试提示，批准按钮仍可点击', async () => {
    const user = userEvent.setup();
    renderWithSession(<ReviewPage />, { user: REVIEWER, route: '/commission/rules/versions/ver-003/review' });

    expect(await screen.findByText('预估加载失败，可重试')).toBeInTheDocument();
    const approve = screen.getByRole('button', { name: '批准' });
    expect(approve).not.toBeDisabled();

    await user.click(approve);
    expect(await screen.findByRole('button', { name: '确认批准' })).toBeInTheDocument();
  });

  it('点击重试后重新拉取成功', async () => {
    const user = userEvent.setup();
    renderWithSession(<ReviewPage />, { user: REVIEWER, route: '/commission/rules/versions/ver-003/review' });

    await screen.findByText('预估加载失败，可重试');
    mockState.impactShouldFail = false;
    await user.click(screen.getByRole('button', { name: '重试' }));

    await waitFor(() => {
      expect(screen.getByText('仅为试算，不产生记录')).toBeInTheDocument();
    });
    expect(screen.queryByText('预估加载失败，可重试')).toBeNull();
  });
});
