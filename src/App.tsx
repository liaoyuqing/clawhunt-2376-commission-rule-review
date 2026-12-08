import { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { ReviewPage } from './pages/ReviewPage';
import { LoginPage } from './pages/LoginPage';
import { ConfigErrorPage } from './pages/ConfigErrorPage';
import { SessionContext } from './session';
import { getDemoConfig, setDemoConfig } from './config/demoConfig';
import { loadDemoConfig } from './config/loadDemoConfig';
import { logout, restoreSession } from './auth/session';
import type { CurrentUser } from './types';

/** 应用路由：启动先取运行期配置，再判登录会话。 */
export function App({ configError: injectedError = '' }: { configError?: string }) {
  const [user, setUser] = useState<CurrentUser | null>(() => restoreSession());
  const [configError, setConfigError] = useState(injectedError);
  const [ready, setReady] = useState(
    () => injectedError !== '' || getDemoConfig() !== null,
  );

  useEffect(() => {
    if (ready) return;
    let alive = true;
    void loadDemoConfig().then(({ config, error }) => {
      if (!alive) return;
      if (config) setDemoConfig(config);
      setConfigError(error);
      setReady(true);
    });
    return () => {
      alive = false;
    };
  }, [ready]);

  if (!ready) {
    return (
      <div className="config-error-page" data-role="config-loading">
        <div className="config-error-card">
          <p>正在加载运行期配置…</p>
        </div>
      </div>
    );
  }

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
