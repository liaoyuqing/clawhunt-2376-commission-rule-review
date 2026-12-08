import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams } from 'react-router-dom';
import type { CurrentUser, DiffResult, ImpactEstimate, RuleVersion } from '../types';
import {
  approveVersion,
  fetchImpact,
  fetchVersion,
  fetchVersionDiff,
  rejectVersion,
  withdrawVersion,
} from '../mock/api';
import { VersionHeader } from '../components/VersionHeader';
import { DiffView } from '../components/DiffView';
import { ImpactPanel } from '../components/ImpactPanel';
import { ActionBar } from '../components/ActionBar';
import { useCurrentUser } from '../session';

/**
 * 版本审批详情页 /commission/rules/versions/:vid/review。
 *
 * 顶部版本信息 + 主体差异视图 + 右侧影响预估 + 底部操作。
 */
export function ReviewPage() {
  const { vid = '' } = useParams<{ vid: string }>();
  const user: CurrentUser = useCurrentUser();

  const [version, setVersion] = useState<RuleVersion | null>(null);
  const [diff, setDiff] = useState<DiffResult | null>(null);
  const [impact, setImpact] = useState<ImpactEstimate | null>(null);
  const [impactLoading, setImpactLoading] = useState(true);
  const [impactError, setImpactError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadImpact = useCallback(async () => {
    setImpactLoading(true);
    setImpactError(null);
    try {
      const data = await fetchImpact(vid, 90);
      setImpact(data);
    } catch (e) {
      setImpactError((e as Error).message);
    } finally {
      setImpactLoading(false);
    }
  }, [vid]);

  useEffect(() => {
    let alive = true;
    setLoadError(null);
    Promise.all([fetchVersion(vid), fetchVersionDiff(vid)])
      .then(([v, d]) => {
        if (!alive) return;
        setVersion(v);
        setDiff(d);
      })
      .catch((e: Error) => {
        if (!alive) return;
        setLoadError(e.message);
      });
    return () => {
      alive = false;
    };
  }, [vid]);

  useEffect(() => {
    void loadImpact();
  }, [loadImpact]);

  const handleApprove = useCallback(async () => {
    setSubmitting(true);
    try {
      await approveVersion(vid);
      setNotice('已批准 ' + (version?.version_no ?? '') + '，将在生效日自动生效。');
    } finally {
      setSubmitting(false);
    }
  }, [vid, version]);

  const handleReject = useCallback(
    async (reason: string) => {
      setSubmitting(true);
      try {
        await rejectVersion(vid, reason);
        setNotice('已驳回 ' + (version?.version_no ?? '') + '。');
      } finally {
        setSubmitting(false);
      }
    },
    [vid, version],
  );

  const handleWithdraw = useCallback(async () => {
    setSubmitting(true);
    try {
      await withdrawVersion(vid);
      setNotice('已撤回 ' + (version?.version_no ?? '') + '。');
    } finally {
      setSubmitting(false);
    }
  }, [vid, version]);

  const diffNode = useMemo(() => {
    if (!diff) return null;
    return <DiffView diff={diff} />;
  }, [diff]);

  if (loadError) {
    return (
      <main className="page page-review" data-role="review-page">
        <p className="list-error" data-role="review-error">
          版本加载失败：{loadError}
        </p>
      </main>
    );
  }

  if (!version || !diff) {
    return (
      <main className="page page-review" data-role="review-page">
        <div className="list-loading" data-role="review-loading">
          加载中…
        </div>
      </main>
    );
  }

  return (
    <main className="page page-review" data-role="review-page">
      <VersionHeader version={version} />

      {notice ? (
        <p className="review-notice" data-role="review-notice">
          {notice}
        </p>
      ) : null}

      <div className="review-body">
        <div className="review-main">{diffNode}</div>
        <ImpactPanel
          impact={impact}
          loading={impactLoading}
          error={impactError}
          onRetry={() => void loadImpact()}
        />
      </div>

      <ActionBar
        user={user}
        version={version}
        submitting={submitting}
        onApprove={handleApprove}
        onReject={handleReject}
        onWithdraw={handleWithdraw}
      />
    </main>
  );
}
