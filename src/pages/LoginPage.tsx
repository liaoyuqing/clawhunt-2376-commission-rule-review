import { useState } from 'react';
import type { CurrentUser } from '../types';
import { mockLogin } from '../auth/session';

/** 演示登录页：输入登录码换取会话；不展示任何身份或码的提示。 */
export function LoginPage({ onLogin }: { onLogin: (user: CurrentUser) => void }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = mockLogin(code);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError('');
    onLogin(result.user);
  }

  return (
    <main className="login-page" data-role="login-page">
      <div className="login-card">
        <h1 className="login-title">提成规则审批台</h1>
        <p className="login-subtitle">请输入演示登录码以进入待审批列表。</p>
        <form className="login-form" data-role="login-form" onSubmit={submit}>
          <label className="login-label" htmlFor="demo-login-code">
            演示登录码
          </label>
          <input
            id="demo-login-code"
            className="login-input"
            data-role="login-code"
            type="password"
            autoComplete="off"
            value={code}
            onChange={(event) => {
              setCode(event.target.value);
              if (error) setError('');
            }}
          />
          <button type="submit" className="btn btn-approve login-submit" data-role="login-submit">
            登录
          </button>
        </form>
        {error ? (
          <p className="login-error" role="alert" data-role="login-error">
            {error}
          </p>
        ) : null}
      </div>
    </main>
  );
}
