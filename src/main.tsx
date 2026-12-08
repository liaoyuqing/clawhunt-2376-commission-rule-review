import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { App } from './App';
import { loadDemoConfig, setDemoConfig } from './config/demoConfig';
import 'tdesign-react/es/style/index.css';
import './styles.css';

const container = document.getElementById('root');
if (!container) throw new Error('缺少 #root 挂载点');

/**
 * 先取运行期配置，再挂载应用：
 * 身份与登录码不在构建产物里，部署时替换 public/demo-config.json 即可。
 * 取不到或字段不全时以 configError 挂载，App 只渲染「配置缺失」页。
 */
async function bootstrap() {
  const { config, error } = await loadDemoConfig();
  if (config) setDemoConfig(config);
  createRoot(container as HTMLElement).render(
    <StrictMode>
      <BrowserRouter>
        <App configError={error} />
      </BrowserRouter>
    </StrictMode>,
  );
}

void bootstrap();
