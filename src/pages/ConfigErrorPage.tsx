/** 配置缺失页：不渲染登录表单，也不渲染任何业务界面。 */
export function ConfigErrorPage({ message }: { message: string }) {
  return (
    <main className="config-error-page" data-role="config-error">
      <div className="config-error-card">
        <h1 className="config-error-title">配置缺失</h1>
        <p className="config-error-message" data-role="config-error-message">
          {message}
        </p>
        <p className="config-error-hint">
          请检查部署目录下的 public/demo-config.json 是否存在、字段是否完整，然后刷新页面。
        </p>
      </div>
    </main>
  );
}
