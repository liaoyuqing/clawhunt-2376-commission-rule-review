import { useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { ReviewPage } from './pages/ReviewPage';
import { LoginPage } from './pages/LoginPage';
import { ConfigErrorPage } from './pages/ConfigErrorPage';
import { SessionContext } from './session';
import { logout, restoreSession } from './auth/session';
import { readConfigError } from './config/demoUsers';
import type { CurrentUser } from './types';

/** 应用路由：待审批列表页与版本审批详情页；入口先校验配置与登录会话。 */
export function App() {
  const [user, setUser] = useState<CurrentUser | null>(() => restoreSession());

  // 每次渲染都重新读环境变量，保证缺少配置时不会退回任何默认身份。
  if (readConfigError() !== '') {
    return <ConfigErrorPage />;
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
