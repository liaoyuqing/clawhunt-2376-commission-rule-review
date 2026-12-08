import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ApprovalListItem } from '../types';
import { fetchApprovalList } from '../mock/api';

/**
 * 待审批列表页 /commission/approvals。
 *
 * 显示全部待审批版本、提交人与提交时间，按提交时间升序（最早提交的先处理）。
 */
export function ApprovalsPage() {
  const [items, setItems] = useState<ApprovalListItem[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchApprovalList()
      .then((list) => {
        if (!alive) return;
        setItems(list);
        setLoading(false);
      })
      .catch((e: Error) => {
        if (!alive) return;
        setError(e.message);
        setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="page page-approvals" data-role="approvals-page">
      <h1 className="page-title">提成规则待审批版本</h1>
      <p className="page-subtitle">按提交时间升序排列，最早提交的版本排在最前面。</p>

      {loading ? (
        <div className="list-loading" data-role="approvals-loading">
          加载中…
        </div>
      ) : null}

      {error ? (
        <p className="list-error" data-role="approvals-error">
          列表加载失败：{error}
        </p>
      ) : null}

      {!loading && !error && items && items.length === 0 ? (
        <div className="list-empty" data-role="approvals-empty">
          暂无待审批版本
        </div>
      ) : null}

      {!loading && !error && items && items.length > 0 ? (
        <table className="list-table" data-role="approvals-table">
          <thead>
            <tr>
              <th>版本号</th>
              <th>规则表名</th>
              <th>提交人</th>
              <th>提交时间</th>
              <th>变更条数</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {items.map((item) => (
              <tr key={item.version.id} data-version-id={item.version.id}>
                <td data-role="cell-version">{item.version.version_no}</td>
                <td data-role="cell-table">{item.version.table_name}</td>
                <td data-role="cell-submitter">{item.version.submitted_by.name}</td>
                <td data-role="cell-submitted-at">{item.version.submitted_at}</td>
                <td data-role="cell-change-count">{item.change_count}</td>
                <td>
                  <Link className="btn btn-link" to={'/commission/rules/versions/' + item.version.id + '/review'}>
                    去审批
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </main>
  );
}
