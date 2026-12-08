/**
 * 演示身份与登录码配置：只从环境变量读取（VITE_DEMO_*），不提供任何默认身份。
 *
 * 任一变量缺失时 configError 非空，应用只渲染「配置缺失」页，不渲染登录表单与业务界面。
 * 本文件不含密钥；生产环境由登录会话（GET /api/v1/me）注入当前用户，不读这些变量。
 */

/** 演示用户（仅 id 与显示名，权限由 mock/data.ts 的角色定义决定）。 */
export interface DemoUser {
  id: string;
  name: string;
}

/** 演示登录码：三个码分别对应三个演示身份，只在本地演示环境使用。 */
export interface DemoCodes {
  submitter: string;
  reviewer: string;
  other: string;
}

interface EnvRecord {
  [key: string]: string | undefined;
}

const env = (import.meta.env ?? {}) as EnvRecord;

/** 必须配置的九个变量；缺失项会原样出现在 configError 中。 */
export const DEMO_ENV_KEYS = [
  'VITE_DEMO_SUBMITTER_ID',
  'VITE_DEMO_SUBMITTER_NAME',
  'VITE_DEMO_REVIEWER_ID',
  'VITE_DEMO_REVIEWER_NAME',
  'VITE_DEMO_OTHER_ID',
  'VITE_DEMO_OTHER_NAME',
  'VITE_DEMO_CODE_SUBMITTER',
  'VITE_DEMO_CODE_REVIEWER',
  'VITE_DEMO_CODE_OTHER',
] as const;

/** 读取一个变量；未设置或空白都算缺失。 */
function read(key: string): string {
  const value = env[key];
  return typeof value === 'string' ? value.trim() : '';
}

/** 现场计算缺失项（测试可在渲染前改变环境变量，再调用本函数）。 */
export function readConfigError(): string {
  const missing = DEMO_ENV_KEYS.filter((key) => read(key) === '');
  if (missing.length === 0) return '';
  return '配置缺失：缺少环境变量 ' + missing.join('、');
}

/** 模块加载时的配置状态；App 渲染前会再读一次，便于测试注入。 */
export const configError: string = readConfigError();

/** 三个演示身份；配置缺失时字段为空，但 App 会先渲染配置缺失页，不会使用空身份。 */
export const demoSubmitter: DemoUser = {
  id: read('VITE_DEMO_SUBMITTER_ID'),
  name: read('VITE_DEMO_SUBMITTER_NAME'),
};

export const demoReviewer: DemoUser = {
  id: read('VITE_DEMO_REVIEWER_ID'),
  name: read('VITE_DEMO_REVIEWER_NAME'),
};

export const demoOther: DemoUser = {
  id: read('VITE_DEMO_OTHER_ID'),
  name: read('VITE_DEMO_OTHER_NAME'),
};

/** 三个登录码；不打印、不拼进错误文案，错误提示统一为「登录码无效」。 */
export const demoCodes: DemoCodes = {
  submitter: read('VITE_DEMO_CODE_SUBMITTER'),
  reviewer: read('VITE_DEMO_CODE_REVIEWER'),
  other: read('VITE_DEMO_CODE_OTHER'),
};
