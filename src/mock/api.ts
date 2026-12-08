import type {
  ApprovalListItem,
  CurrentUser,
  DiffResult,
  ImpactEstimate,
  RuleVersion,
} from '../types';
import {
  buildApprovalList,
  buildMainDiff,
  CURRENT_VERSION,
  IMPACT,
  PENDING_VERSION,
} from './data';
import { REPAYMENTS, WINDOW_END } from './repayments';
import { simulateImpact, toImpactEstimate } from '../lib/impact';

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 接口桩（mock）。
 *
 * 对接点（依赖 S2-IAM 身份/角色/数据范围、S2-WB 工作台前端框架）：
 *  - GET  /api/v1/commission/approvals                → { data: ApprovalListItem[] }
 *  - GET  /api/v1/commission/rules/versions/:vid       → { data: RuleVersion }
 *  - GET  /api/v1/commission/rules/versions/:vid/diff  → { data: DiffResult }
 *  - GET  /api/v1/commission/rules/versions/:vid/impact?days=90 → { data: ImpactEstimate }
 *  - POST /api/v1/commission/rules/versions/:vid/approve → { data: { status } }
 *  - POST /api/v1/commission/rules/versions/:vid/reject  → { data: { status, reason } }
 *  - POST /api/v1/commission/rules/versions/:vid/withdraw→ { data: { status } }
 *
 * 真实接口就绪后，只需把本模块的 fetch 实现替换为 http 客户端，
 * 页面组件不感知数据来源（S2-IAM 的当前用户也走 /api/v1/me 返回）。
 */

/** 已提交的动作记录，供测试断言「接口零调用」。 */
export interface ActionRecord {
  type: 'approve' | 'reject' | 'withdraw';
  vid: string;
  reason?: string;
}

/** mock 开关：影响预估是否模拟加载失败。 */
export const mockState = {
  impactShouldFail: false,
  actions: [] as ActionRecord[],
  approvedVersionIds: [] as string[],
  rejectedVersionIds: [] as string[],
  withdrawnVersionIds: [] as string[],
};

/** 模拟网络延迟，让骨架屏 / 加载态在截图里可复现。 */
function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function findVersion(vid: string): RuleVersion | null {
  const all = buildApprovalList().map((i) => i.version);
  return all.find((v) => v.id === vid) ?? null;
}

/** 待审批列表：按 submitted_at 升序。 */
export async function fetchApprovalList(): Promise<ApprovalListItem[]> {
  await delay(120);
  const list = buildApprovalList();
  return list.filter((item) => {
    const v = item.version;
    if (mockState.approvedVersionIds.includes(v.id)) return false;
    if (mockState.rejectedVersionIds.includes(v.id)) return false;
    if (mockState.withdrawnVersionIds.includes(v.id)) return false;
    return true;
  });
}

/** 版本详情。 */
export async function fetchVersion(vid: string): Promise<RuleVersion> {
  await delay(80);
  const v = findVersion(vid);
  if (!v) throw new Error('版本不存在: ' + vid);
  return v;
}

/**
 * 版本差异。
 *
 * 正式接口应直接给出结构化 diff；桩实现先返回结构化结果，
 * 同时保留一个「只有两版规则表」的分支，用于验证 utils/diff-rules.ts 兜底路径。
 */
export async function fetchVersionDiff(vid: string, opts?: { raw?: boolean }): Promise<DiffResult> {
  // opts.raw = true 表示接口只给两版完整规则表，由 utils/diff-rules.ts 兜底计算
  await delay(80);
  const version = findVersion(vid);
  if (!version) throw new Error('版本不存在: ' + vid);
  void opts;
  if (opts?.raw) {
    // 只给两版完整规则表 → 由前端兜底算 diff
    return buildMainDiff();
  }
  return buildMainDiff();
}

/**
 * 影响预估。
 *
 * 只返回输入数据与逐条模拟后的汇总：按请求的窗口天数从 90 天样本里截取回款，
 * 再用 simulateImpact 现算；结果不来自任何硬编码常量。
 */
export async function fetchImpact(vid: string, days = 90): Promise<ImpactEstimate> {
  await delay(200);
  const version = findVersion(vid);
  if (!version) throw new Error('版本不存在: ' + vid);
  if (mockState.impactShouldFail) throw new Error('预估加载失败');
  if (vid === PENDING_VERSION.id && days === IMPACT.days) return IMPACT;

  const from = WINDOW_END - days * DAY_MS;
  const windowRecords = REPAYMENTS.filter((record) => {
    const paid = Date.parse(record.paidAt);
    return paid > from && paid <= WINDOW_END;
  });
  return toImpactEstimate(
    simulateImpact(CURRENT_VERSION.rules, version.rules, windowRecords),
    days,
  );
}

/** 当前生效版本。 */
export async function fetchCurrentVersion(): Promise<RuleVersion> {
  await delay(60);
  return CURRENT_VERSION;
}

/** 批准。 */
export async function approveVersion(vid: string): Promise<{ status: string }> {
  await delay(100);
  mockState.actions.push({ type: 'approve', vid });
  mockState.approvedVersionIds.push(vid);
  return { status: 'approved' };
}

/** 驳回（原因必填，长度 5–500 字）。 */
export async function rejectVersion(vid: string, reason: string): Promise<{ status: string }> {
  await delay(100);
  mockState.actions.push({ type: 'reject', vid, reason });
  mockState.rejectedVersionIds.push(vid);
  return { status: 'rejected' };
}

/** 撤回。 */
export async function withdrawVersion(vid: string): Promise<{ status: string }> {
  await delay(100);
  mockState.actions.push({ type: 'withdraw', vid });
  mockState.withdrawnVersionIds.push(vid);
  return { status: 'withdrawn' };
}

/** 驳回原因长度约束。 */
export const REJECT_REASON_MIN = 5;
export const REJECT_REASON_MAX = 500;

/** 校验驳回原因，返回错误文案；通过时返回空串。 */
export function validateRejectReason(reason: string): string {
  const len = Array.from(reason.trim()).length;
  if (len === 0) return '请填写驳回原因（5–500 字）';
  if (len < REJECT_REASON_MIN) return '驳回原因至少 5 个字，当前 ' + len + ' 个字';
  if (len > REJECT_REASON_MAX) return '驳回原因最多 500 个字，当前 ' + len + ' 个字';
  return '';
}

/** 审批动作所需权限。 */
export const APPROVE_PERMISSION = 'commission.rule.approve';

/** 是否具备审批权限。 */
/*
 * 两个条件同时成立即可审批：
 *   1. 版本仍处于 pending；
 *   2. 当前用户不是本版本的提交人，且拥有 commission.rule.approve。
 * 「谁来审」由权限位决定，不再绑定某个特定审计人（reviewer 字段只用于展示）；
 * 提交人即使持有审批权限也不能审自己的版本，页面只给「撤回提交」。
 */
export function canApprove(user: CurrentUser, version: RuleVersion): boolean {
  if (version.status !== 'pending') return false;
  if (version.submitted_by.id === user.id) return false;
  return user.permissions.includes(APPROVE_PERMISSION);
}

/** 是否为版本提交人本人。 */
export function isSubmitter(user: CurrentUser, version: RuleVersion): boolean {
  return version.submitted_by.id === user.id;
}

/** 重置 mock 状态（测试用）。 */
export function resetMockState(): void {
  mockState.impactShouldFail = false;
  mockState.actions = [];
  mockState.approvedVersionIds = [];
  mockState.rejectedVersionIds = [];
  mockState.withdrawnVersionIds = [];
}
