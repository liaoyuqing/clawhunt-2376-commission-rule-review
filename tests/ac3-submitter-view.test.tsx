import { describe, expect, it, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { ReviewPage } from '../src/pages/ReviewPage';
import { renderWithSession } from './setup';
import { resetMockState } from '../src/mock/api';
import { PENDING_VERSION, REVIEWER, SUBMITTER, viewerOf } from '../src/mock/data';

/**
 * AC3 的正面与反面：mock 里提交人李哲（u-1021）与审核人王磊（u-9001）是两个不同的人，
 * 用 ?viewer= 切换登录身份，验证提交人本人只能撤回、审核人才能批准/驳回，
 * 且两种视角下差异视图都正常渲染（只读差异不因身份而消失）。
 */
describe('提交人与审核人身份分离（AC3）', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('mock 数据里提交人与审核人不是同一个人', () => {
    expect(PENDING_VERSION.submitted_by.id).toBe('u-1021');
    expect(PENDING_VERSION.submitted_by.name).toBe('李哲');
    expect(PENDING_VERSION.reviewer?.id).toBe('u-9001');
    expect(PENDING_VERSION.reviewer?.name).toBe('王磊');
    expect(PENDING_VERSION.submitted_by.id).not.toBe(PENDING_VERSION.reviewer?.id);
  });

  it('?viewer=submitter：只有「撤回提交」，批准与驳回在 DOM 中不存在', async () => {
    const user = viewerOf('?viewer=submitter');
    expect(user.id).toBe(SUBMITTER.id);
    renderWithSession(<ReviewPage />, {
      user,
      route: '/commission/rules/versions/ver-003/review',
    });

    expect(await screen.findByRole('button', { name: '撤回提交' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '批准' })).toBeNull();
    expect(screen.queryByRole('button', { name: '驳回' })).toBeNull();
    expect(screen.queryByRole('button', { name: '确认批准' })).toBeNull();
    expect(screen.queryByRole('button', { name: '确认驳回' })).toBeNull();
    // 连驳回原因的输入框都不渲染，也就无法从提交人视角发起驳回
    expect(document.querySelector('[data-role="reject-reason"]')).toBeNull();
    expect(document.querySelector('[data-role="approve-dialog"]')).toBeNull();
    // 说明行指出审批由审核人执行
    expect(await screen.findByText(/审批操作由审核人 王磊 执行/)).toBeInTheDocument();
  });

  it('默认视角（?viewer 缺省）= 审核人：批准与驳回存在，撤回提交不存在', async () => {
    const user = viewerOf('');
    expect(user.id).toBe(REVIEWER.id);
    renderWithSession(<ReviewPage />, {
      user,
      route: '/commission/rules/versions/ver-003/review',
    });

    expect(await screen.findByRole('button', { name: '批准' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '驳回' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '撤回提交' })).toBeNull();
  });

  it('两种视角下四类差异分区仍完整渲染（顺序 新增 → 删除 → 修改 → 仅调序）', async () => {
    const expected = ['added', 'removed', 'modified', 'reordered'];

    for (const search of ['?viewer=submitter', '']) {
      const view = renderWithSession(<ReviewPage />, {
        user: viewerOf(search),
        route: '/commission/rules/versions/ver-003/review',
      });
      await screen.findByRole('button', search ? { name: '撤回提交' } : { name: '批准' });
      const sections = Array.from(document.querySelectorAll('[data-diff-section]')).map((el) =>
        el.getAttribute('data-diff-section'),
      );
      expect(sections).toEqual(expected);
      view.unmount();
    }
  });
});
