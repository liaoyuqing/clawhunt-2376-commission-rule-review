import { vi } from 'vitest';
import type { DemoConfig } from '../src/config/demoConfig';
import { setDemoConfig } from '../src/config/demoConfig';

// Node 26 的全局 localStorage 需要 --localstorage-file；vitest 的 jsdom window
// 会因此拿到 undefined。这里补一个内存 Storage，让「未写 Web Storage」的断言可执行。
const storageData = new Map<string, string>();
const testLocalStorage = {
  get length() {
    return storageData.size;
  },
  clear() {
    storageData.clear();
  },
  getItem(key: string) {
    return storageData.has(key) ? storageData.get(key)! : null;
  },
  key(index: number) {
    return Array.from(storageData.keys())[index] ?? null;
  },
  removeItem(key: string) {
    storageData.delete(key);
  },
  setItem(key: string, value: string) {
    storageData.set(key, String(value));
  },
} as Storage;
if (typeof window !== 'undefined') {
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: testLocalStorage,
  });
}

/**
 * 测试用的运行期配置：同一份 JSON fixture 通过注入的 fetcher 提供给 loadDemoConfig，
 * 不依赖 jsdom 的静态文件服务，也不读 import.meta.env。
 */
export const TEST_CONFIG: DemoConfig = {
  users: {
    submitter: { id: 'demo-sub-001', name: '演示提交人A' },
    reviewer: { id: 'demo-rev-001', name: '演示审核人B' },
    other: { id: 'demo-oth-001', name: '演示其他审批人C' },
  },
  codes: {
    submitter: 'test-code-sub',
    reviewer: 'test-code-rev',
    other: 'test-code-oth',
  },
};

/** 造一个只返回 fixture 的 fetcher；demo-config 用例可传缺字段的对象。 */
export function makeConfigFetcher(config: unknown = TEST_CONFIG) {
  return vi.fn(async () => new Response(JSON.stringify(config), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  }));
}

/** 让全局 fetch 返回 fixture；App 启动加载或默认 fetcher 用例使用。 */
export function stubConfigFetch(config: unknown = TEST_CONFIG) {
  const mock = makeConfigFetcher(config);
  vi.stubGlobal('fetch', mock);
  return mock;
}

stubConfigFetch();
setDemoConfig(TEST_CONFIG);
