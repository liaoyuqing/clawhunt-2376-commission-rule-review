import type { DiffResult } from '../types';
import { DIFF_GROUP_LABEL, DIFF_GROUP_ORDER } from '../utils/diff-rules';
import {
  AddedRuleRow,
  ModifiedRuleBlock,
  RemovedRuleRow,
  ReorderedRuleRow,
} from './DiffGroups';

/**
 * 差异视图主体。
 *
 * 分组顺序固定为「新增 → 删除 → 修改 → 仅调序」，每组带条数徽标；
 * 某组为空则整组不渲染（不显示「0 条」）。
 */
export function DiffView({ diff }: { diff: DiffResult }) {
  const groups: Record<(typeof DIFF_GROUP_ORDER)[number], number> = {
    added: diff.added.length,
    removed: diff.removed.length,
    modified: diff.modified.length,
    reordered: diff.reordered.length,
  };

  return (
    <section className="diff-view" data-role="diff-view">
      <h2 className="diff-view-title">与当前生效版本的差异</h2>

      {DIFF_GROUP_ORDER.map((group) => {
        if (groups[group] === 0) return null;

        return (
          <section
            key={group}
            className={'diff-group diff-group-' + group}
            data-diff-section={group}
            data-count={groups[group]}
          >
            <h3 className="diff-group-title">
              <span className="diff-group-name">{DIFF_GROUP_LABEL[group]}</span>
              <span className="diff-group-count" data-role="group-count">
                {groups[group]} 条
              </span>
            </h3>

            {group === 'added' ? (
              <table className="diff-table">
                <thead>
                  <tr>
                    <th className="diff-cell-flag">类型</th>
                    <th>规则名称</th>
                    <th>适用业务线</th>
                    <th>基础计提比例</th>
                    <th>顺序</th>
                  </tr>
                </thead>
                <tbody>
                  {diff.added.map((rule) => (
                    <AddedRuleRow key={rule.id} rule={rule} />
                  ))}
                </tbody>
              </table>
            ) : null}

            {group === 'removed' ? (
              <table className="diff-table">
                <thead>
                  <tr>
                    <th className="diff-cell-flag">类型</th>
                    <th>规则名称</th>
                    <th>适用业务线</th>
                    <th>基础计提比例</th>
                    <th>顺序</th>
                  </tr>
                </thead>
                <tbody>
                  {diff.removed.map((rule) => (
                    <RemovedRuleRow key={rule.id} rule={rule} />
                  ))}
                </tbody>
              </table>
            ) : null}

            {group === 'modified' ? (
              <div className="diff-modified-list">
                {diff.modified.map((rule) => (
                  <ModifiedRuleBlock
                    key={rule.id}
                    id={rule.id}
                    name={rule.name}
                    businessLine={rule.business_line}
                    fields={rule.fields}
                    orderNote={rule.orderNote}
                  />
                ))}
              </div>
            ) : null}

            {group === 'reordered' ? (
              <ul className="diff-reordered-list">
                {diff.reordered.map((rule) => (
                  <ReorderedRuleRow
                    key={rule.id}
                    id={rule.id}
                    name={rule.name}
                    businessLine={rule.business_line}
                    oldIndex={rule.old_index}
                    newIndex={rule.new_index}
                  />
                ))}
              </ul>
            ) : null}
          </section>
        );
      })}
    </section>
  );
}
