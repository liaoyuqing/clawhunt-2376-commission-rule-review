import { useMemo } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { ReviewPage } from './pages/ReviewPage';
import { SessionContext, userByAlias } from './session';

/** 应用路由：待审批列表页与版本审批详情页。 */
export function App() {
  const alias = useMemo(
    () => new URLSearchParams(window.location.search).get('as'),
    [],
  );
  const user = useMemo(() => userByAlias(alias), [alias]);

  return (
    <SessionContext.Provider value={user}>
      <Routes>
        <Route path="/commission/approvals" element={<ApprovalsPage />} />
        <Route path="/commission/rules/versions/:vid/review" element={<ReviewPage />} />
        <Route path="*" element={<Navigate to="/commission/approvals" replace />} />
      </Routes>
    </SessionContext.Provider>
  );
}
