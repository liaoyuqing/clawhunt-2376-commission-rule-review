import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { ReviewPage } from './pages/ReviewPage';
import { LoginPage } from './pages/LoginPage';
import { ConfigErrorPage } from './pages/ConfigErrorPage';
import { SessionContext } from './session';
import { logout, restoreSession } from './auth/session';
import type { CurrentUser } from './types';

/** 应用路由：待审批列表页与版本审批详情页；入口先判运行期配置与登录会话。 */
export function App({ configError = '' }: { configError?: string }) {
  const [user, setUser] = useState<CurrentUser | null>(() => restoreSession());

  if (configError !== '') {
    return <ConfigErrorPage message={configError} />;
  }

  if (!user) {
    return <LoginPage onLogin={setUser} />;
  }

  return (
    <SessionContext.Provider value={user}>
      <div className="userbar" data-role="userbar">
        <span className="userbar-label">
          当前用户：<strong data-role="current-user">{user.name}</strong>
        </span>
        <button
          type="button"
          className="btn btn-link userbar-logout"
          data-role="logout"
          onClick={() => {
            logout();
            setUser(null);
          }}
        >
          退出登录
        </button>
      </div>
      <Routes>
        <Route path="/commission/approvals" element={<ApprovalsPage />} />
        <Route path="/commission/rules/versions/:vid/review" element={<ReviewPage />} />
        <Route path="*" element={<Navigate to="/commission/approvals" replace />} />
      </Routes>
    </SessionContext.Provider>
  );
}
