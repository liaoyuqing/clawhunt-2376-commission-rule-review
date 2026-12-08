// 每个测试文件都 import 本模块：jest-dom matcher 在这里注册；
// 页面级用例统一走「先登录、再渲染 App」的真实入口，不注入 SessionContext。
import '@testing-library/jest-dom/vitest';

import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../src/App';
import { setDemoConfig, type DemoRole } from '../src/config/demoConfig';
import { logout, mockLogin } from '../src/auth/session';
import { TEST_CONFIG } from './env';

export type { DemoRole };

/** 用指定角色的登录码建立会话；失败直接抛错，避免测试静默使用空身份。 */
export function loginAs(role: DemoRole) {
  setDemoConfig(TEST_CONFIG);
  logout();
  const result = mockLogin(TEST_CONFIG.codes[role]);
  if (!result.ok) throw new Error('测试登录失败: ' + result.error);
  return result.user;
}

/** 先登录，再按指定路由渲染完整 App（含登录门禁与用户条）。 */
export function renderAs(role: DemoRole, route = '/commission/approvals') {
  loginAs(role);
  return render(
    <MemoryRouter initialEntries={[route]}>
      <App />
    </MemoryRouter>,
  );
}
