import { describe, expect, it, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { renderAs } from './setup';
import { resetMockState } from '../src/mock/api';

/** 测试 7：无审批权限用户，底部无任何按钮，提示条存在。 */
describe('只读用户', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('底部无操作按钮并提示无审批权限', async () => {
    // 提交人码登录，但打开的是别人提交的 ver-004：非提交人 + 无审批权 → 只读
    renderAs('submitter', '/commission/rules/versions/ver-004/review');

    expect(await screen.findByText('你当前无审批权限')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '批准' })).toBeNull();
    expect(screen.queryByRole('button', { name: '驳回' })).toBeNull();
    expect(screen.queryByRole('button', { name: '撤回提交' })).toBeNull();
  });
});
