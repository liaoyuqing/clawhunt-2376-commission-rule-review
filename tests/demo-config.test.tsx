import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../src/App';
import { loadDemoConfig, setDemoConfig } from '../src/config/demoConfig';
import { TEST_CONFIG, stubConfigFetch } from './env';

function without(path: 'users.reviewer.name' | 'codes.other') {
  const copy = JSON.parse(JSON.stringify(TEST_CONFIG));
  if (path === 'users.reviewer.name') delete copy.users.reviewer.name;
  else delete copy.codes.other;
  return copy;
}

/**
 * 运行期配置：loadDemoConfig 用 fetch 读取 public/demo-config.json 并校验；
 * 字段缺失或请求失败都返回 error，App 只渲染「配置缺失」页，不回落到任何默认身份。
 */
describe('运行期 demo-config.json', () => {
  beforeEach(() => {
    setDemoConfig(TEST_CONFIG);
  });

  afterEach(() => {
    setDemoConfig(TEST_CONFIG);
    stubConfigFetch();
    vi.restoreAllMocks();
  });

  it('fetch 返回完整配置时按 JSON 取值，error 为空', async () => {
    const fetchMock = stubConfigFetch();
    const result = await loadDemoConfig();
    expect(result.error).toBe('');
    expect(result.config).toEqual(TEST_CONFIG);
    expect(fetchMock).toHaveBeenCalledWith('/demo-config.json', { cache: 'no-store' });
  });

  it('缺少 users.reviewer.name 时返回错误并列出字段名，不提供默认身份', async () => {
    stubConfigFetch(without('users.reviewer.name'));
    const result = await loadDemoConfig();
    expect(result.config).toBeNull();
    expect(result.error).toContain('配置缺失');
    expect(result.error).toContain('users.reviewer.name');
  });

  it('fetch 失败时 App 渲染配置缺失页，不渲染登录表单与业务界面', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => {
      throw new Error('network down');
    }));
    const result = await loadDemoConfig();
    expect(result.config).toBeNull();
    expect(result.error).toContain('demo-config.json');

    render(
      <MemoryRouter initialEntries={['/commission/approvals']}>
        <App configError={result.error} />
      </MemoryRouter>,
    );
    expect(screen.getByText('配置缺失')).toBeInTheDocument();
    expect(document.querySelector('[data-role="config-error-message"]')?.textContent).toContain(
      'demo-config.json',
    );
    expect(screen.queryByRole('button', { name: '登录' })).toBeNull();
    expect(document.querySelector('[data-role="approvals-page"]')).toBeNull();
  });
});
