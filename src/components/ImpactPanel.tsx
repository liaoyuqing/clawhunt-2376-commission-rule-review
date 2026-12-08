import type { ImpactEstimate } from '../types';
import { centsToYuan, formatSignedCents } from '../utils/format';

/**
 * 影响预估面板（右侧）。
 *
 * 三块数字：最近 90 天回款按新旧版本试算的总额变化、受影响业务员数、受影响合同数。
 * 固定说明：仅为试算，不产生记录。
 */

export function ImpactPanel({
  impact,
  loading,
  error,
  onRetry,
}: {
  impact: ImpactEstimate | null;
  loading: boolean;
  error: string | null;
  onRetry: () => void;
}) {
  if (loading) {
    return (
      <aside className="impact-panel" data-impact-state="loading" aria-label="影响预估">
        <h3 className="impact-title">影响预估</h3>
        <div className="impact-skeleton" data-skeleton="block">
          <span className="skeleton-bar" />
          <span className="skeleton-bar" />
        </div>
        <div className="impact-skeleton" data-skeleton="block">
          <span className="skeleton-bar" />
        </div>
        <div className="impact-skeleton" data-skeleton="block">
          <span className="skeleton-bar" />
        </div>
        <p className="impact-note">仅为试算，不产生记录</p>
      </aside>
    );
  }

  if (error) {
    return (
      <aside className="impact-panel" data-impact-state="error" aria-label="影响预估">
        <h3 className="impact-title">影响预估</h3>
        <p className="impact-error" data-role="impact-error">
          预估加载失败，可重试
        </p>
        <button type="button" className="impact-retry" onClick={onRetry}>
          重试
        </button>
        <p className="impact-note">仅为试算，不产生记录</p>
      </aside>
    );
  }

  if (!impact) return null;

  const delta = impact.new_total_cents - impact.old_total_cents;
  const deltaClass = delta > 0 ? 'impact-delta-up' : delta < 0 ? 'impact-delta-down' : 'impact-delta-flat';

  return (
    <aside className="impact-panel" data-impact-state="ready" aria-label="影响预估">
      <h3 className="impact-title">影响预估</h3>

      <div className="impact-block" data-metric="total">
        <span className="impact-label">最近 {impact.days} 天回款总额变化</span>
        <span className={'impact-value ' + deltaClass} data-role="impact-delta">
          {delta === 0 ? '无变化' : formatSignedCents(delta)}
        </span>
        <span className="impact-sub">
          旧版本 {centsToYuan(impact.old_total_cents)} 元 → 新版本{' '}
          {centsToYuan(impact.new_total_cents)} 元
        </span>
      </div>

      <div className="impact-block" data-metric="salespersons">
        <span className="impact-label">受影响业务员数</span>
        <span className="impact-value" data-role="impact-salespersons">
          {impact.affected_salespersons}
        </span>
      </div>

      <div className="impact-block" data-metric="contracts">
        <span className="impact-label">受影响合同数</span>
        <span className="impact-value" data-role="impact-contracts">
          {impact.affected_contracts}
        </span>
      </div>

      <div className="impact-block" data-metric="sample">
        <span className="impact-label">试算口径</span>
        <span className="impact-sub" data-role="impact-sample">
          {impact.sample_records} 条回款逐条模拟，{impact.changed_records} 条佣金发生变化
          {impact.max_drop_tier ? '，最大降幅 ' + impact.max_drop_tier : ''}
        </span>
      </div>

      <p className="impact-note" data-role="impact-note">
        仅为试算，不产生记录
      </p>
    </aside>
  );
}
