import { describe, expect, it, beforeEach } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ReviewPage } from '../src/pages/ReviewPage';
import { renderWithSession } from './setup';
import { mockState, resetMockState } from '../src/mock/api';
import { REVIEWER } from '../src/mock/data';

/** 测试 5（AC2）：驳回未填原因时确认按钮 disabled 且接口零调用；4 字仍 disabled；5 字可提交。 */
describe('驳回原因必填（AC2）', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('未填原因时确认按钮 disabled，填写后可用', async () => {
    const user = userEvent.setup();
    renderWithSession(<ReviewPage />, { user: REVIEWER, route: '/commission/rules/versions/ver-003/review' });

    await screen.findByRole('button', { name: '驳回' });
    await user.click(screen.getByRole('button', { name: '驳回' }));

    const confirm = await screen.findByRole('button', { name: '确认驳回' });
    expect(confirm).toBeDisabled();

    const textarea = screen.getByRole('textbox', { name: /驳回原因/ });
    await user.type(textarea, '原因不足');
    expect(screen.getByRole('button', { name: '确认驳回' })).toBeDisabled();

    await user.type(textarea, '字');
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '确认驳回' })).not.toBeDisabled();
    });
  });

  it('未填原因直接点击确认时接口零调用', async () => {
    const user = userEvent.setup();
    renderWithSession(<ReviewPage />, { user: REVIEWER, route: '/commission/rules/versions/ver-003/review' });

    await screen.findByRole('button', { name: '驳回' });
    await user.click(screen.getByRole('button', { name: '驳回' }));
    const confirm = await screen.findByRole('button', { name: '确认驳回' });
    expect(confirm).toBeDisabled();

    // disabled 的按钮点击不会触发 onClick
    await user.click(confirm);
    expect(mockState.actions).toHaveLength(0);
  });

  it('填写 5 字后确认会调用驳回接口', async () => {
    const user = userEvent.setup();
    renderWithSession(<ReviewPage />, { user: REVIEWER, route: '/commission/rules/versions/ver-003/review' });

    await screen.findByRole('button', { name: '驳回' });
    await user.click(screen.getByRole('button', { name: '驳回' }));
    await user.type(await screen.findByRole('textbox', { name: /驳回原因/ }), '阶梯档位不一致');
    await user.click(screen.getByRole('button', { name: '确认驳回' }));

    await waitFor(() => {
      expect(mockState.actions).toHaveLength(1);
    });
    expect(mockState.actions[0].type).toBe('reject');
    expect(mockState.actions[0].reason).toBe('阶梯档位不一致');
  });
});
