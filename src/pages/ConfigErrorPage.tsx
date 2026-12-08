import { readConfigError } from '../config/demoUsers';

/** 配置缺失页：不渲染登录表单，也不渲染任何业务界面。 */
export function ConfigErrorPage() {
  const message = readConfigError();
  return (
    <main className="config-error-page" data-role="config-error">
      <div className="config-error-card">
        <h1 className="config-error-title">配置缺失</h1>
        <p className="config-error-message" data-role="config-error-message">
          {message}
        </p>
        <p className="config-error-hint">
          请按 .env.example 配置全部 VITE_DEMO_* 变量后重启开发服务器。
        </p>
      </div>
    </main>
  );
}
