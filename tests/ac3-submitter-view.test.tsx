import { describe, expect, it, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { ReviewPage } from '../src/pages/ReviewPage';
import { renderWithSession } from './setup';
import { resetMockState } from '../src/mock/api';
import { OTHER_APPROVER, PENDING_VERSION, REVIEWER, SUBMITTER, viewerOf } from '../src/mock/data';

/**
 * AC3 的正面与反面（r7 口径）：登录身份与是否提交人分离，
 * 提交人李哲只能撤回；非提交人（审核人王磊、第三个审批人陈可）都能批准/驳回。
 * 判定条件是「不是本版本提交人 + 持有 commission.rule.approve」，不再绑定特定审计人。
 */
describe('提交人与非提交人（AC3）', () => {
  beforeEach(() => {
    resetMockState();
  });

  it('mock 数据里提交人与审核人不是同一个人', () => {
    expect(PENDING_VERSION.submitted_by.id).toBe(SUBMITTER.id);
    expect(PENDING_VERSION.submitted_by.name).toBe(SUBMITTER.name);
    expect(PENDING_VERSION.reviewer?.id).toBe(REVIEWER.id);
    expect(PENDING_VERSION.reviewer?.name).toBe(REVIEWER.name);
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

  it('?viewer=other：非提交人但不是本版本审核人，同样看到批准与驳回', async () => {
    const user = viewerOf('?viewer=other');
    expect(user.id).toBe(OTHER_APPROVER.id);
    // 陈可既不是提交人，也不是本版本被指定的审核人
    expect(user.id).not.toBe(PENDING_VERSION.submitted_by.id);
    expect(user.id).not.toBe(PENDING_VERSION.reviewer?.id);
    renderWithSession(<ReviewPage />, {
      user,
      route: '/commission/rules/versions/ver-003/review',
    });

    expect(await screen.findByRole('button', { name: '批准' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '驳回' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '撤回提交' })).toBeNull();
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

  it('三种视角下四类差异分区仍完整渲染（顺序 新增 → 删除 → 修改 → 仅调序）', async () => {
    const expected = ['added', 'removed', 'modified', 'reordered'];

    for (const search of ['?viewer=submitter', '?viewer=other', '']) {
      const view = renderWithSession(<ReviewPage />, {
        user: viewerOf(search),
        route: '/commission/rules/versions/ver-003/review',
      });
      await screen.findByRole('button', search === '?viewer=submitter' ? { name: '撤回提交' } : { name: '批准' });
      const sections = Array.from(document.querySelectorAll('[data-diff-section]')).map((el) =>
        el.getAttribute('data-diff-section'),
      );
      expect(sections).toEqual(expected);
      view.unmount();
    }
  });
});
