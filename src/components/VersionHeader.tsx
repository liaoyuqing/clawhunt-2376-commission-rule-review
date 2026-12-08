import { useState } from 'react';
import type { RuleVersion } from '../types';

/** 版本信息区：规则表、版本号、生效日期、提交人、变更说明（只读，无编辑入口）。 */
export function VersionHeader({ version }: { version: RuleVersion }) {
  const [expanded, setExpanded] = useState(false);
  const long = version.change_note.length > 60;

  return (
    <header className="version-header" data-role="version-header">
      <dl className="version-meta">
        <div className="version-meta-item">
          <dt>规则表</dt>
          <dd data-role="meta-table">{version.table_name}</dd>
        </div>
        <div className="version-meta-item">
          <dt>版本号</dt>
          <dd data-role="meta-version">{version.version_no}</dd>
        </div>
        <div className="version-meta-item">
          <dt>生效日期</dt>
          <dd data-role="meta-effective">{version.effective_date}</dd>
        </div>
        <div className="version-meta-item">
          <dt>提交人</dt>
          <dd data-role="meta-submitter">{version.submitted_by.name}</dd>
        </div>
        {version.reviewer ? (
          <div className="version-meta-item">
            <dt>审核人</dt>
            <dd data-role="meta-reviewer">{version.reviewer.name}</dd>
          </div>
        ) : null}
        <div className="version-meta-item">
          <dt>提交时间</dt>
          <dd data-role="meta-submitted-at">{version.submitted_at}</dd>
        </div>
      </dl>

      <div className="version-note">
        <span className="version-note-label">变更说明</span>
        <p className="version-note-text" data-role="change-note">
          {long && !expanded ? version.change_note.slice(0, 60) + '…' : version.change_note}
        </p>
        {long ? (
          <button type="button" className="version-note-toggle" onClick={() => setExpanded((v) => !v)}>
            {expanded ? '收起' : '展开'}
          </button>
        ) : null}
      </div>
    </header>
  );
}
