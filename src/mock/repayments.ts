import type { Repayment } from '../types';

/**
 * 90 天回款样本（虚构数据，固定种子）。
 *
 * - 全部数据由固定种子的线性同余发生器（LCG）生成，任何一次构建/测试得到的
 *   300 条记录逐字节相同，不依赖当前时间、时区或随机源。
 * - 金额单位「分」，时间统一 UTC；业务员、合同编号均为虚构编号。
 * - 本文件只提供输入数据，不提供任何试算结果数字。
 */

/** 试算窗口终点（UTC）。固定常量，避免样本随运行时间漂移。 */
export const WINDOW_END = Date.UTC(2026, 11, 1, 0, 0, 0);

/** 统计窗口天数。 */
export const WINDOW_DAYS = 90;

const DAY_MS = 24 * 60 * 60 * 1000;

/** 固定种子的 LCG：同一 seed 必得同一序列。 */
function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/** 规则行 id 与抽样权重（权重和 = 100）。 */
const PLAN_WEIGHTS: Array<{ planId: string; weight: number }> = [
  { planId: 'r-001', weight: 45 },
  { planId: 'r-002', weight: 22 },
  { planId: 'r-003', weight: 18 },
  { planId: 'r-004', weight: 10 },
  { planId: 'r-005', weight: 5 },
];

function pickPlan(value: number): string {
  const point = value * 100;
  let cursor = 0;
  for (const item of PLAN_WEIGHTS) {
    cursor += item.weight;
    if (point < cursor) return item.planId;
  }
  return PLAN_WEIGHTS[PLAN_WEIGHTS.length - 1].planId;
}

function tierOf(amount: number): number {
  if (amount >= 3000000) return 3;
  if (amount >= 1000000) return 2;
  return 1;
}

function buildRecords(count: number): Repayment[] {
  const random = createRandom(2376);
  const records: Repayment[] = [];
  for (let i = 0; i < count; i += 1) {
    const dayOffset = Math.floor(random() * WINDOW_DAYS);
    const hour = Math.floor(random() * 24);
    const minute = Math.floor(random() * 60);
    const paidAt = WINDOW_END - dayOffset * DAY_MS;
    const date = new Date(paidAt);
    const iso =
      date.toISOString().slice(0, 11) +
      String(hour).padStart(2, '0') +
      ':' +
      String(minute).padStart(2, '0') +
      ':00Z';
    const amount = 200000 + Math.floor(random() * 4800000);
    records.push({
      id: 'pay-' + String(i + 1).padStart(3, '0'),
      paidAt: iso,
      amount,
      planId: pickPlan(random()),
      tier: tierOf(amount),
      salespersonId: 's-' + String(1 + Math.floor(random() * 12)).padStart(2, '0'),
      contractId: 'c-' + String(1 + Math.floor(random() * 40)).padStart(3, '0'),
    });
  }
  return records;
}

/** 300 条 90 天回款样本（固定种子，逐次构建一致）。 */
export const REPAYMENTS: Repayment[] = buildRecords(300);
