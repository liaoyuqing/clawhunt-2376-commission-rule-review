import type { CommissionRule, DiscountRow, FieldDiff, TierRow } from '../types';
import { displayValue, formatFactor, formatRate } from '../utils/format';

/**
 * 差异分组的行渲染。
 *
 * 呈现约定：
 *  - 新增行：整行浅绿底 + 左侧绿条 + 「新增」标签
 *  - 删除行：整行浅红底 + 左侧红条 + 「删除」标签 + 名称删除线
 *  - 修改行：单元格级对比，逐字段显示「旧值 → 新值」
 *  - 仅调序：单独一组的紧凑列表，显示「旧序 n → 新序 m」
 */

export function AddedRuleRow({ rule }: { rule: CommissionRule }) {
  return (
    <tr className="diff-row diff-row-added" data-diff-group="added" data-rule-id={rule.id}>
      <td className="diff-cell diff-cell-flag">
        <span className="diff-tag diff-tag-added">新增</span>
      </td>
      <td className="diff-cell">{rule.name}</td>
      <td className="diff-cell">{rule.business_line}</td>
      <td className="diff-cell">{formatRate(rule.base_rate)}</td>
      <td className="diff-cell">旧序 {rule.order_index}</td>
    </tr>
  );
}

export function RemovedRuleRow({ rule }: { rule: CommissionRule }) {
  return (
    <tr className="diff-row diff-row-removed" data-diff-group="removed" data-rule-id={rule.id}>
      <td className="diff-cell diff-cell-flag">
        <span className="diff-tag diff-tag-removed">删除</span>
      </td>
      <td className="diff-cell">
        <span className="diff-name-strike">{rule.name}</span>
      </td>
      <td className="diff-cell">{rule.business_line}</td>
      <td className="diff-cell">{formatRate(rule.base_rate)}</td>
      <td className="diff-cell">旧序 {rule.order_index}</td>
    </tr>
  );
}

/** 阶梯小表格：左「旧版本」右「新版本」，按 from 对齐。 */
export function TierCompareTable({ rows }: { rows: TierRow[] }) {
  return (
    <table className="diff-mini-table" data-mini-table="tiers">
      <thead>
        <tr>
          <th>档位起点（元）</th>
          <th>旧版本</th>
          <th>新版本</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={'tier-' + String(row.from)} data-marker={row.marker || 'none'}>
            <td>{row.from === null ? '—' : (row.from / 100).toLocaleString('zh-CN')}</td>
            <td className={row.oldRate === null ? 'diff-cell-empty' : 'diff-old'}>
              {row.oldRate === null ? '—' : formatRate(row.oldRate)}
            </td>
            <td className={row.nextRate === null ? 'diff-cell-empty' : 'diff-new'}>
              {row.nextRate === null ? '—' : formatRate(row.nextRate)}
              {row.marker ? <span className="diff-marker">{row.marker}</span> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 折扣系数小表格。 */
export function DiscountCompareTable({ rows }: { rows: DiscountRow[] }) {
  return (
    <table className="diff-mini-table" data-mini-table="discounts">
      <thead>
        <tr>
          <th>区间起点（元）</th>
          <th>旧版本</th>
          <th>新版本</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={'disc-' + String(row.from)} data-marker={row.marker || 'none'}>
            <td>{row.from === null ? '—' : (row.from / 100).toLocaleString('zh-CN')}</td>
            <td className={row.oldFactor === null ? 'diff-cell-empty' : 'diff-old'}>
              {row.oldFactor === null ? '—' : formatFactor(row.oldFactor)}
            </td>
            <td className={row.nextFactor === null ? 'diff-cell-empty' : 'diff-new'}>
              {row.nextFactor === null ? '—' : formatFactor(row.nextFactor)}
              {row.marker ? <span className="diff-marker">{row.marker}</span> : null}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** 标量字段的「旧值 → 新值」。 */
export function FieldCompare({ field }: { field: FieldDiff }) {
  return (
    <div className="diff-field" data-field={field.key}>
      <span className="diff-field-label">{field.label}</span>
      <span className="diff-old" data-role="old">
        {displayValue(field.old)}
      </span>
      <span className="diff-arrow" aria-hidden="true">
        →
      </span>
      <span className="diff-new" data-role="new">
        {displayValue(field.next)}
      </span>
    </div>
  );
}

/** 修改行：逐字段对比 + 嵌套小表格。 */
export function ModifiedRuleBlock({
  id,
  name,
  businessLine,
  fields,
  orderNote,
}: {
  id: string;
  name: string;
  businessLine: string;
  fields: FieldDiff[];
  orderNote?: string;
}) {
  return (
    <div className="diff-row diff-row-modified" data-diff-group="modified" data-rule-id={id}>
      <div className="diff-modified-head">
        <span className="diff-tag diff-tag-modified">修改</span>
        <span className="diff-modified-name">{name}</span>
        <span className="diff-modified-line">{businessLine}</span>
        {orderNote ? <span className="diff-order-note">{orderNote}</span> : null}
      </div>
      <div className="diff-modified-fields">
        {fields.map((field) => (
          <div key={field.key} className="diff-field-block">
            {field.kind === 'tiers' ? (
              <>
                <span className="diff-field-label">{field.label}</span>
                <TierCompareTable rows={field.rows as TierRow[]} />
              </>
            ) : field.kind === 'discounts' ? (
              <>
                <span className="diff-field-label">{field.label}</span>
                <DiscountCompareTable rows={field.rows as DiscountRow[]} />
              </>
            ) : (
              <FieldCompare field={field} />
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

/** 仅调序行：紧凑列表。 */
export function ReorderedRuleRow({
  id,
  name,
  businessLine,
  oldIndex,
  newIndex,
}: {
  id: string;
  name: string;
  businessLine: string;
  oldIndex: number;
  newIndex: number;
}) {
  return (
    <li className="diff-row diff-row-reordered" data-diff-group="reordered" data-rule-id={id}>
      <span className="diff-reordered-name">{name}</span>
      <span className="diff-reordered-line">{businessLine}</span>
      <span className="diff-reordered-order" data-role="order">
        旧序 {oldIndex} → 新序 {newIndex}
      </span>
    </li>
  );
}
