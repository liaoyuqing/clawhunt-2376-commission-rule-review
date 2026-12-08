import { describe, expect, it, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { ReviewPage } from '../src/pages/ReviewPage';
import { renderWithSession } from './setup';
import { resetMockState } from '../src/mock/api';
import { VIEW_ONLY } from '../src/mock/data';

/** 测试 7：无审批权限用户，底部无任何按钮，提示条存在。 */
describe('只读用户', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('底部无操作按钮并提示无审批权限', async () => {
    renderWithSession(<ReviewPage />, {
      user: VIEW_ONLY,
      route: '/commission/rules/versions/ver-003/review',
    });

    expect(await screen.findByText('你当前无审批权限')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '批准' })).toBeNull();
    expect(screen.queryByRole('button', { name: '驳回' })).toBeNull();
    expect(screen.queryByRole('button', { name: '撤回提交' })).toBeNull();
  });
});
