import type { DemoConfig, DemoRole, DemoUser } from './demoConfig';

/**
 * 运行期配置加载器：默认用全局 fetch 读 /demo-config.json；
 * 单测传入自造 fetcher 注入同一份 JSON，不依赖 jsdom 的静态文件服务。
 */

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

export async function loadDemoConfig(
  fetcher: typeof fetch = fetch,
): Promise<{ config: DemoConfig | null; error: string }> {
  try {
    const response = await fetcher('/demo-config.json');
    if (!response.ok) {
      return { config: null, error: '配置缺失：无法读取运行期配置文件（HTTP ' + response.status + '）' };
    }
    return normalize(await response.json());
  } catch {
    return { config: null, error: '配置缺失：无法读取运行期配置文件 /demo-config.json' };
  }
}
