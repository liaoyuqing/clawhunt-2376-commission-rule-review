/**
 * 运行期演示配置：应用启动时 fetch('/demo-config.json') 读取，不从构建期环境变量读身份。
 *
 * 配置文件部署在 public/ 下（部署时替换），不进入打包产物；身份只用于本地演示。
 * 取不到、HTTP 非 2xx、JSON 解析失败或字段缺失时返回 error，App 只渲染「配置缺失」页。
 */

export type DemoRole = 'submitter' | 'reviewer' | 'other';

export interface DemoUser {
  id: string;
  name: string;
}

export interface DemoConfig {
  users: Record<DemoRole, DemoUser>;
  codes: Record<DemoRole, string>;
}

const ROLES: DemoRole[] = ['submitter', 'reviewer', 'other'];

const REQUIRED_FIELDS = [
  'users.submitter.id',
  'users.submitter.name',
  'users.reviewer.id',
  'users.reviewer.name',
  'users.other.id',
  'users.other.name',
  'codes.submitter',
  'codes.reviewer',
  'codes.other',
];

let activeConfig: DemoConfig | null = null;

/** 启动时由 main.tsx 在校验通过后注入；测试直接注入内存配置。 */
export function setDemoConfig(config: DemoConfig | null): void {
  activeConfig = config;
}

export function getDemoConfig(): DemoConfig | null {
  return activeConfig;
}

/**
 * 惰性身份引用：属性在渲染/比较时实时读取当前运行期配置。
 * mock 数据在模块加载时构造，不能在模块顶层固化身份。
 */
export function runtimeUser(role: DemoRole): DemoUser {
  return {
    get id(): string {
      return activeConfig?.users[role].id ?? '';
    },
    get name(): string {
      return activeConfig?.users[role].name ?? '';
    },
  };
}

function readPath(source: unknown, path: string): unknown {
  let cursor: unknown = source;
  for (const part of path.split('.')) {
    if (cursor === null || typeof cursor !== 'object') return undefined;
    cursor = (cursor as Record<string, unknown>)[part];
  }
  return cursor;
}

function normalize(raw: unknown): { config: DemoConfig; error: '' } | { config: null; error: string } {
  const missing = REQUIRED_FIELDS.filter((path) => {
    const value = readPath(raw, path);
    return typeof value !== 'string' || value.trim() === '';
  });
  if (missing.length > 0) {
    return { config: null, error: '配置缺失：缺少字段 ' + missing.join('、') };
  }

  const users = {} as Record<DemoRole, DemoUser>;
  const codes = {} as Record<DemoRole, string>;
  for (const role of ROLES) {
    users[role] = {
      id: String(readPath(raw, 'users.' + role + '.id')).trim(),
      name: String(readPath(raw, 'users.' + role + '.name')).trim(),
    };
    codes[role] = String(readPath(raw, 'codes.' + role)).trim();
  }
  return { config: { users, codes }, error: '' };
}

/** 启动时读取运行期配置；任何失败都返回可展示的 error，不回落到默认身份。 */
export async function loadDemoConfig(
  url = '/demo-config.json',
): Promise<{ config: DemoConfig | null; error: string }> {
  try {
    const response = await fetch(url, { cache: 'no-store' });
    if (!response.ok) {
      return { config: null, error: '配置缺失：无法读取 ' + url + '（HTTP ' + response.status + '）' };
    }
    return normalize(await response.json());
  } catch {
    return { config: null, error: '配置缺失：无法读取运行期配置文件 ' + url };
  }
}
