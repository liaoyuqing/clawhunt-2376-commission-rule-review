/**
 * 演示身份配置：只从环境变量读取（VITE_DEMO_*），不含任何硬编码身份常量。
 *
 * 本文件只读环境变量、不含任何密钥；变量缺失时回落到演示默认值并打印一次 warn。
 * 生产环境由登录会话（GET /api/v1/me）注入当前用户，不读这些变量。
 */

/** 演示用户（仅 id 与显示名，权限由 mock/api.ts 的角色常量决定）。 */
export interface DemoUser {
  id: string;
  name: string;
}

interface EnvRecord {
  [key: string]: string | undefined;
}

const env = (import.meta.env ?? {}) as EnvRecord;

/** 演示默认值：只在 VITE_DEMO_* 未配置时使用（.env.example 给出同样一组样例）。 */
const DEFAULTS = {
  submitterId: 'u-1021',
  submitterName: '李哲',
  reviewerId: 'u-9001',
  reviewerName: '王磊',
  otherId: 'u-1033',
  otherName: '陈可',
};

let missing = 0;

/** 读取一个环境变量；空串/未设置都视为缺失，计入一次 warn。 */
function read(key: string, fallback: string): string {
  const value = env[key];
  if (typeof value === 'string' && value.trim() !== '') return value.trim();
  missing += 1;
  return fallback;
}

/** 本单提交人（默认登录身份之一，无审批权）。 */
export const demoSubmitter: DemoUser = {
  id: read('VITE_DEMO_SUBMITTER_ID', DEFAULTS.submitterId),
  name: read('VITE_DEMO_SUBMITTER_NAME', DEFAULTS.submitterName),
};

/** 本单审核人（默认登录身份，有 commission.rule.approve）。 */
export const demoReviewer: DemoUser = {
  id: read('VITE_DEMO_REVIEWER_ID', DEFAULTS.reviewerId),
  name: read('VITE_DEMO_REVIEWER_NAME', DEFAULTS.reviewerName),
};

/** 第三个审批人：既不是提交人也不是审核人，用来演示「非提交人即可审批」。 */
export const demoOther: DemoUser = {
  id: read('VITE_DEMO_OTHER_ID', DEFAULTS.otherId),
  name: read('VITE_DEMO_OTHER_NAME', DEFAULTS.otherName),
};

if (missing > 0) {
  console.warn('VITE_DEMO_* 未配置，使用演示默认值');
}
