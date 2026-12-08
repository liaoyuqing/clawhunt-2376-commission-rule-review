import { describe, expect, it, beforeEach } from 'vitest';
import { screen } from '@testing-library/react';
import { renderAs } from './setup';
import { resetMockState } from '../src/mock/api';
import { OTHER_APPROVER, PENDING_VERSION, REVIEWER, SUBMITTER } from '../src/mock/data';

/**
 * AC3：登录身份与是否提交人分离。用提交人登录码进入时只能撤回；
 * 用审核人/第三审批人的登录码进入时（非提交人 + 有审批位）能批准与驳回。
 * 身份只来自登录会话，URL 查询参数不会切换身份。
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

  it('提交人码登录：当前用户是提交人，只有「撤回提交」，批准与驳回在 DOM 中不存在', async () => {
    renderAs('submitter', '/commission/rules/versions/ver-003/review');
    expect(await screen.findByRole('button', { name: '撤回提交' })).toBeInTheDocument();
    expect(document.querySelector('[data-role="current-user"]')?.textContent).toBe(SUBMITTER.name);
    expect(screen.queryByRole('button', { name: '批准' })).toBeNull();
    expect(screen.queryByRole('button', { name: '驳回' })).toBeNull();
    expect(screen.queryByRole('button', { name: '确认批准' })).toBeNull();
    expect(screen.queryByRole('button', { name: '确认驳回' })).toBeNull();
    expect(document.querySelector('[data-role="reject-reason"]')).toBeNull();
    expect(document.querySelector('[data-role="approve-dialog"]')).toBeNull();
    expect(
      await screen.findByText(new RegExp('审批操作由审核人 ' + REVIEWER.name + ' 执行')),
    ).toBeInTheDocument();
  });

  it('审核人码登录（非提交人）：看到批准与驳回，不显示撤回提交', async () => {
    renderAs('reviewer', '/commission/rules/versions/ver-003/review');
    expect(await screen.findByRole('button', { name: '批准' })).toBeInTheDocument();
    expect(document.querySelector('[data-role="current-user"]')?.textContent).toBe(REVIEWER.name);
    expect(screen.getByRole('button', { name: '驳回' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '撤回提交' })).toBeNull();
  });

  it('第三审批人码登录：非提交人且非本版本审核人，同样看到批准与驳回', async () => {
    renderAs('other', '/commission/rules/versions/ver-003/review');
    expect(OTHER_APPROVER.id).not.toBe(PENDING_VERSION.submitted_by.id);
    expect(OTHER_APPROVER.id).not.toBe(PENDING_VERSION.reviewer?.id);
    expect(await screen.findByRole('button', { name: '批准' })).toBeInTheDocument();
    expect(document.querySelector('[data-role="current-user"]')?.textContent).toBe(OTHER_APPROVER.name);
    expect(screen.getByRole('button', { name: '驳回' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '撤回提交' })).toBeNull();
  });

  it('URL 上的 ?viewer=reviewer 不会切换身份：提交人码登录仍是提交人', async () => {
    renderAs('submitter', '/commission/rules/versions/ver-003/review?viewer=reviewer');
    expect(await screen.findByRole('button', { name: '撤回提交' })).toBeInTheDocument();
    expect(document.querySelector('[data-role="current-user"]')?.textContent).toBe(SUBMITTER.name);
    expect(screen.queryByRole('button', { name: '批准' })).toBeNull();
  });

  it('三个登录身份下四类差异分区仍完整渲染（顺序 新增 → 删除 → 修改 → 仅调序）', async () => {
    const expected = ['added', 'removed', 'modified', 'reordered'];
    const roles = ['submitter', 'reviewer', 'other'] as const;

    for (const role of roles) {
      const view = renderAs(role, '/commission/rules/versions/ver-003/review');
      await screen.findByRole('button', { name: role === 'submitter' ? '撤回提交' : '批准' });
      const sections = Array.from(document.querySelectorAll('[data-diff-section]')).map((el) =>
        el.getAttribute('data-diff-section'),
      );
      expect(sections).toEqual(expected);
      view.unmount();
    }
  });
});
