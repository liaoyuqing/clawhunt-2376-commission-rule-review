import { useState } from 'react';
import type { CurrentUser, RuleVersion } from '../types';
import {
  canApprove,
  isSubmitter,
  REJECT_REASON_MAX,
  REJECT_REASON_MIN,
  validateRejectReason,
} from '../mock/api';

/**
 * 底部操作区。
 *
 * 三种形态（判定只看「是不是提交人 + 有没有审批权限」，不绑定某个审计人）：
 *  - 提交人本人查看：只渲染「撤回提交」一个按钮，批准、驳回、驳回原因输入都不渲染。
 *  - 非提交人且持有 commission.rule.approve：显示「批准」与「驳回」。
 *  - 没有审批权限：只读，底部无任何操作按钮。
 */

export type ActionOutcome = 'approved' | 'rejected' | 'withdrawn';

export function ActionBar({
  user,
  version,
  submitting,
  onApprove,
  onReject,
  onWithdraw,
}: {
  user: CurrentUser;
  version: RuleVersion;
  submitting: boolean;
  onApprove: () => Promise<void>;
  onReject: (reason: string) => Promise<void>;
  onWithdraw: () => Promise<void>;
}) {
  const [dialog, setDialog] = useState<'none' | 'approve' | 'reject' | 'withdraw'>('none');
  const [reason, setReason] = useState('');
  const [touched, setTouched] = useState(false);

  const submitterView = isSubmitter(user, version);
  const approverView = canApprove(user, version) && !submitterView;
  const reviewerName = version.reviewer?.name ?? '本版本审核人';

  if (!approverView && !submitterView) {
    return (
      <div className="action-bar" data-role="action-bar" data-action-mode="readonly">
        <p className="action-readonly" data-role="readonly-tip">
          你当前无审批权限
        </p>
      </div>
    );
  }

  const reasonError = validateRejectReason(reason);
  const reasonValid = reasonError === '';
  const showReasonError = touched && !reasonValid;
  const trimmed = reason.trim();

  async function closeThen(action: () => Promise<void>) {
    await action();
    setDialog('none');
    setReason('');
    setTouched(false);
  }

  return (
    <div className="action-bar" data-role="action-bar" data-action-mode={submitterView ? 'submitter' : 'approver'}>
      {submitterView ? (
        <>
          <p className="action-hint" data-role="submitter-hint">
            你是本单提交人，审批操作由审核人 {reviewerName} 执行。
          </p>
          <button
            type="button"
            className="btn btn-withdraw"
            data-role="withdraw-btn"
            disabled={submitting}
            onClick={() => setDialog('withdraw')}
          >
            撤回提交
          </button>
        </>
      ) : (
        <>
          <button
            type="button"
            className="btn btn-approve"
            data-role="approve-btn"
            disabled={submitting}
            onClick={() => setDialog('approve')}
          >
            批准
          </button>
          <button
            type="button"
            className="btn btn-reject"
            data-role="reject-btn"
            disabled={submitting}
            onClick={() => setDialog('reject')}
          >
            驳回
          </button>
        </>
      )}

      {approverView && dialog === 'approve' ? (
        <div className="dialog-mask" data-role="approve-dialog">
          <div className="dialog" role="dialog" aria-label="批准确认">
            <h3 className="dialog-title">确认批准 {version.version_no}？</h3>
            <p className="dialog-text" data-role="approve-confirm-text">
              批准后将在 {version.effective_date} 自动生效，此操作会记录审批人与审批时间。
            </p>
            <div className="dialog-actions">
              <button type="button" className="btn" data-role="approve-cancel" onClick={() => setDialog('none')}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-approve"
                data-role="approve-confirm"
                disabled={submitting}
                onClick={() => void closeThen(onApprove)}
              >
                确认批准
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {approverView && dialog === 'reject' ? (
        <div className="dialog-mask" data-role="reject-dialog">
          <div className="dialog" role="dialog" aria-label="驳回原因">
            <h3 className="dialog-title">驳回 {version.version_no}</h3>
            <label className="dialog-label" htmlFor="reject-reason">
              驳回原因（{REJECT_REASON_MIN}–{REJECT_REASON_MAX} 字，必填）
            </label>
            <textarea
              id="reject-reason"
              className="dialog-textarea"
              data-role="reject-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => setTouched(true)}
              aria-describedby="reject-reason-hint"
            />
            <p className="dialog-hint" id="reject-reason-hint">
              请说明驳回原因，例如阶梯档位与业务线不一致（至少 5 个字）
            </p>
            {showReasonError ? (
              <p className="dialog-error" data-role="reject-reason-error">
                {reasonError}
              </p>
            ) : null}
            <div className="dialog-actions">
              <button type="button" className="btn" data-role="reject-cancel" onClick={() => setDialog('none')}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-reject"
                data-role="reject-confirm"
                disabled={submitting || !reasonValid}
                onClick={() => {
                  setTouched(true);
                  if (!reasonValid) return;
                  void closeThen(() => onReject(trimmed));
                }}
              >
                确认驳回
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {submitterView && dialog === 'withdraw' ? (
        <div className="dialog-mask" data-role="withdraw-dialog">
          <div className="dialog" role="dialog" aria-label="撤回确认">
            <h3 className="dialog-title">确认撤回 {version.version_no}？</h3>
            <p className="dialog-text" data-role="withdraw-confirm-text">
              撤回后本版本回到草稿状态，需要重新提交审批。
            </p>
            <div className="dialog-actions">
              <button type="button" className="btn" data-role="withdraw-cancel" onClick={() => setDialog('none')}>
                取消
              </button>
              <button
                type="button"
                className="btn btn-withdraw"
                data-role="withdraw-confirm"
                disabled={submitting}
                onClick={() => void closeThen(onWithdraw)}
              >
                确认撤回
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
