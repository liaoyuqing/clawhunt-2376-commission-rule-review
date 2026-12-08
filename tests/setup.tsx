// 每个测试文件都 import 本模块：jest-dom 的 matcher 扩展在这里注册，
// 不依赖 vitest.setupFiles 的相对路径解析。
import '@testing-library/jest-dom/vitest';

import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { SessionContext } from '../src/session';
import type { CurrentUser } from '../src/types';
import { REVIEWER } from '../src/mock/data';

/** 用指定用户与初始路由渲染组件；带 :vid 的路由会真正挂上 Route 以便 useParams 取到版本号。 */
export function renderWithSession(
  ui: ReactElement,
  opts: { user?: CurrentUser; route?: string } = {},
) {
  const user = opts.user ?? REVIEWER;
  const route = opts.route ?? '/commission/approvals';
  const result = render(
    <SessionContext.Provider value={user}>
      <MemoryRouter initialEntries={[route]}>
        <Routes>
          <Route path="/commission/approvals" element={ui} />
          <Route path="/commission/rules/versions/:vid/review" element={ui} />
        </Routes>
      </MemoryRouter>
    </SessionContext.Provider>
  );
  return result;
}
