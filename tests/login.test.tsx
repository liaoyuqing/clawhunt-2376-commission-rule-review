import { beforeEach, describe, expect, it } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../src/App';
import { setDemoConfig } from '../src/config/demoConfig';
import { REVIEWER } from '../src/mock/data';
import { logout, mockLogin, restoreSession } from '../src/auth/session';
import { TEST_CONFIG } from './env';

function renderApp() {
  return render(
    <MemoryRouter initialEntries={['/commission/approvals']}>
      <App />
    </MemoryRouter>,
  );
}

/** 登录门禁：错误码拒绝、正确码建立会话、token 只存内存、退出清会话。 */
describe('演示登录', () => {
  beforeEach(() => {
    setDemoConfig(TEST_CONFIG);
    logout();
    window.sessionStorage.clear();
    window.localStorage.clear();
  });

  it('登录码错误时显示「登录码无效」，不建立会话', async () => {
    const user = userEvent.setup();
    renderApp();
    await user.type(screen.getByLabelText('演示登录码'), 'not-a-valid-code');
    await user.click(screen.getByRole('button', { name: '登录' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('登录码无效');
    expect(screen.queryByText('提成规则待审批版本')).toBeNull();
    expect(restoreSession()).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.length).toBe(0);
  });

  it('正确登录码建立会话，进入待审批列表并显示当前用户', async () => {
    const user = userEvent.setup();
    renderApp();
    await user.type(screen.getByLabelText('演示登录码'), TEST_CONFIG.codes.reviewer);
    await user.click(screen.getByRole('button', { name: '登录' }));

    expect(await screen.findByText('提成规则待审批版本')).toBeInTheDocument();
    expect(document.querySelector('[data-role="current-user"]')?.textContent).toBe(REVIEWER.name);
    expect(restoreSession()?.name).toBe(REVIEWER.name);
  });

  it('登录后 token 只存内存，不写入 sessionStorage 或 localStorage', async () => {
    const user = userEvent.setup();
    renderApp();
    await user.type(screen.getByLabelText('演示登录码'), TEST_CONFIG.codes.reviewer);
    await user.click(screen.getByRole('button', { name: '登录' }));
    await screen.findByText('提成规则待审批版本');

    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.length).toBe(0);
    expect(restoreSession()).not.toBeNull();
  });

  it('退出登录后回到登录页，会话被清除且存储仍为空', async () => {
    const user = userEvent.setup();
    renderApp();
    await user.type(screen.getByLabelText('演示登录码'), TEST_CONFIG.codes.reviewer);
    await user.click(screen.getByRole('button', { name: '登录' }));
    await screen.findByText('提成规则待审批版本');

    await user.click(screen.getByRole('button', { name: '退出登录' }));
    expect(await screen.findByRole('button', { name: '登录' })).toBeInTheDocument();
    expect(restoreSession()).toBeNull();
    expect(window.sessionStorage.length).toBe(0);
    expect(window.localStorage.length).toBe(0);
  });

  it('mockLogin 对空码与错误码都返回统一错误，不泄露码的任何信息', () => {
    expect(mockLogin('')).toEqual({ ok: false, error: '登录码无效' });
    expect(mockLogin('wrong-code')).toEqual({ ok: false, error: '登录码无效' });
  });
});
