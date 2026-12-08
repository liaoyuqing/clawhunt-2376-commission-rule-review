import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { App } from '../src/App';
import { TEST_ENV } from './env';

function stubAll() {
  for (const [key, value] of Object.entries(TEST_ENV)) vi.stubEnv(key, value);
}

/**
 * 演示身份与登录码只从 VITE_DEMO_* 读取：九项齐全时按配置取值；
 * 任一缺失时 configError 列出变量名，App 只渲染配置缺失页、不出现登录表单，
 * 也不会回落到任何默认身份。
 */
describe('演示身份环境变量（VITE_DEMO_*）', () => {
  afterEach(() => {
    stubAll();
    vi.restoreAllMocks();
  });

  it('九项齐全时按环境变量取值，configError 为空', async () => {
    const mod = await import('../src/config/demoUsers');
    expect(mod.readConfigError()).toBe('');
    expect(mod.demoSubmitter).toEqual({ id: TEST_ENV.VITE_DEMO_SUBMITTER_ID, name: TEST_ENV.VITE_DEMO_SUBMITTER_NAME });
    expect(mod.demoReviewer).toEqual({ id: TEST_ENV.VITE_DEMO_REVIEWER_ID, name: TEST_ENV.VITE_DEMO_REVIEWER_NAME });
    expect(mod.demoOther).toEqual({ id: TEST_ENV.VITE_DEMO_OTHER_ID, name: TEST_ENV.VITE_DEMO_OTHER_NAME });
    expect(mod.demoCodes).toEqual({
      submitter: TEST_ENV.VITE_DEMO_CODE_SUBMITTER,
      reviewer: TEST_ENV.VITE_DEMO_CODE_REVIEWER,
      other: TEST_ENV.VITE_DEMO_CODE_OTHER,
    });
  });

  it('缺失任一变量时 configError 列出缺失变量名，不提供默认身份', async () => {
    vi.resetModules();
    vi.stubEnv('VITE_DEMO_REVIEWER_NAME', '');
    const mod = await import('../src/config/demoUsers');
    expect(mod.readConfigError()).toContain('VITE_DEMO_REVIEWER_NAME');
    expect(mod.readConfigError()).toContain('配置缺失');
    expect(mod.configError).toContain('VITE_DEMO_REVIEWER_NAME');
    expect(mod.demoReviewer.name).toBe('');
  });

  it('配置缺失时 App 渲染配置缺失页，不渲染登录表单与业务界面', async () => {
    vi.stubEnv('VITE_DEMO_OTHER_NAME', '');
    render(
      <MemoryRouter initialEntries={['/commission/approvals']}>
        <App />
      </MemoryRouter>,
    );
    expect(await screen.findByText('配置缺失')).toBeInTheDocument();
    expect(screen.getByText(/VITE_DEMO_OTHER_NAME/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '登录' })).toBeNull();
    expect(document.querySelector('[data-role="login-form"]')).toBeNull();
    expect(document.querySelector('[data-role="approvals-page"]')).toBeNull();
  });
});
