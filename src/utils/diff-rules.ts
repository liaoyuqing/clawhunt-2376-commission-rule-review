import type {
  CommissionRule,
  DiffResult,
  DiscountRow,
  FieldDiff,
  TierRow,
} from '../types';

/**
 * 前端 diff 兜底实现。
 *
 * 背景：正式接口（GET /api/v1/commission/rules/versions/{vid}/diff）按客户约定
 * 应当返回结构化差异（added / removed / modified / reordered）。但接口尚未就绪时
 * （依赖 S2-WB 工作台前端框架，见 README「对接点」），页面只能拿到「当前生效版本」
 * 与「待审批版本」两份完整规则表，此时由本模块算出同样的结构，
 * 保证页面渲染与后续接入真实接口时行为一致。
 *
 * 匹配规则：
 *  1. 按规则行 id 建索引；old 有 new 无 → 删除；new 有 old 无 → 新增。
 *  2. 两侧都有的行逐字段比较，得到「旧值 → 新值」。
 *  3. 阶梯（tiers）按 from 对齐；折扣系数（discounts）按 from 对齐。
 *     一侧缺行时该侧留空，并在该行标记「新增档位」/「删除档位」。
 *  4. 先判「字段全等但 order_index 不同」→ 仅调序；
 *     字段有变又调了序的仍算「修改」，调序信息作为 orderNote 附注显示。
 */

/** 单个字段的可比较值。 */
type FieldValue = string | number | null;

interface RuleFieldSpec {
  key: string;
  label: string;
  get(rule: CommissionRule): FieldValue;
}

/** 参与逐字段比较的标量字段。 */
const SCALAR_FIELDS: RuleFieldSpec[] = [
  { key: 'name', label: '规则名称', get: (r) => r.name },
  { key: 'business_line', label: '适用业务线', get: (r) => r.business_line },
  { key: 'base_rate', label: '基础计提比例', get: (r) => r.base_rate },
  { key: 'effective_date', label: '生效日期', get: (r) => r.effective_date },
];

/** 对齐阶梯档位：按 from 升序并排。 */
export function alignTiers(oldTiers: CommissionRule['tiers'], nextTiers: CommissionRule['tiers']): TierRow[] {
  const oldMap = new Map(oldTiers.map((t) => [t.from, t.rate]));
  const nextMap = new Map(nextTiers.map((t) => [t.from, t.rate]));
  const keys = Array.from(new Set([...oldMap.keys(), ...nextMap.keys()])).sort((a, b) => a - b);
  return keys.map((from) => {
    const oldRate = oldMap.has(from) ? (oldMap.get(from) as number) : null;
    const nextRate = nextMap.has(from) ? (nextMap.get(from) as number) : null;
    let marker: TierRow['marker'] = '';
    if (oldRate === null) marker = '新增档位';
    else if (nextRate === null) marker = '删除档位';
    return { from, oldRate, nextRate, marker };
  });
}

/** 对齐折扣系数：按 from 升序并排。 */
export function alignDiscounts(
  oldDiscounts: CommissionRule['discounts'],
  nextDiscounts: CommissionRule['discounts'],
): DiscountRow[] {
  const oldMap = new Map(oldDiscounts.map((d) => [d.from, d.factor]));
  const nextMap = new Map(nextDiscounts.map((d) => [d.from, d.factor]));
  const keys = Array.from(new Set([...oldMap.keys(), ...nextMap.keys()])).sort((a, b) => a - b);
  return keys.map((from) => {
    const oldFactor = oldMap.has(from) ? (oldMap.get(from) as number) : null;
    const nextFactor = nextMap.has(from) ? (nextMap.get(from) as number) : null;
    let marker: DiscountRow['marker'] = '';
    if (oldFactor === null) marker = '新增档位';
    else if (nextFactor === null) marker = '删除档位';
    return { from, oldFactor, nextFactor, marker };
  });
}

function isSameScalar(a: FieldValue, b: FieldValue): boolean {
  if (a === null || b === null) return a === b;
  return String(a) === String(b);
}

/** 判断两个规则的标量字段是否全部相等。 */
export function scalarsEqual(oldRule: CommissionRule, nextRule: CommissionRule): boolean {
  return SCALAR_FIELDS.every((spec) => isSameScalar(spec.get(oldRule), spec.get(nextRule)));
}

/** 判断两个规则的嵌套结构是否相等（阶梯按 from+rate，折扣按 from+factor）。 */
export function nestedEqual(oldRule: CommissionRule, nextRule: CommissionRule): boolean {
  const tierKey = (r: CommissionRule) =>
    r.tiers.map((t) => t.from + ':' + t.rate).sort().join('|');
  const discountKey = (r: CommissionRule) =>
    r.discounts.map((d) => d.from + ':' + d.factor).sort().join('|');
  return tierKey(oldRule) === tierKey(nextRule) && discountKey(oldRule) === discountKey(nextRule);
}

/** 计算单个规则行在两版之间的差异，产出与接口同构的字段列表。 */
export function diffRule(oldRule: CommissionRule, nextRule: CommissionRule): FieldDiff[] {
  const fields: FieldDiff[] = [];
  for (const spec of SCALAR_FIELDS) {
    const oldValue = spec.get(oldRule);
    const nextValue = spec.get(nextRule);
    if (!isSameScalar(oldValue, nextValue)) {
      fields.push({ key: spec.key, label: spec.label, old: oldValue, next: nextValue, kind: 'scalar' });
    }
  }

  const tierRows = alignTiers(oldRule.tiers, nextRule.tiers);
  if (tierRows.some((r) => r.oldRate !== r.nextRate)) {
    fields.push({ key: 'tiers', label: '阶梯', old: null, next: null, kind: 'tiers', rows: tierRows });
  }

  const discountRows = alignDiscounts(oldRule.discounts, nextRule.discounts);
  if (discountRows.some((r) => r.oldFactor !== r.nextFactor)) {
    fields.push({
      key: 'discounts',
      label: '折扣系数',
      old: null,
      next: null,
      kind: 'discounts',
      rows: discountRows,
    });
  }

  return fields;
}

/**
 * 计算两版规则表的结构化差异。
 *
 * @param oldRules 当前生效版本的规则行
 * @param nextRules 待审批版本的规则行
 */
export function diffRules(oldRules: CommissionRule[], nextRules: CommissionRule[]): DiffResult {
  const oldMap = new Map(oldRules.map((r) => [r.id, r]));
  const nextMap = new Map(nextRules.map((r) => [r.id, r]));

  const added: CommissionRule[] = [];
  const removed: CommissionRule[] = [];
  const modified: DiffResult['modified'] = [];
  const reordered: DiffResult['reordered'] = [];

  for (const rule of nextRules) {
    if (!oldMap.has(rule.id)) added.push(rule);
  }
  for (const rule of oldRules) {
    if (!nextMap.has(rule.id)) removed.push(rule);
  }

  for (const nextRule of nextRules) {
    const oldRule = oldMap.get(nextRule.id);
    if (!oldRule) continue;

    const fieldsChanged = !scalarsEqual(oldRule, nextRule);
    const nestedChanged = !nestedEqual(oldRule, nextRule);
    const orderChanged = oldRule.order_index !== nextRule.order_index;

    if (fieldsChanged || nestedChanged) {
      modified.push({
        id: nextRule.id,
        name: nextRule.name,
        business_line: nextRule.business_line,
        fields: diffRule(oldRule, nextRule),
        orderNote: orderChanged
          ? '旧序 ' + oldRule.order_index + ' → 新序 ' + nextRule.order_index
          : undefined,
      });
    } else if (orderChanged) {
      reordered.push({
        id: nextRule.id,
        name: nextRule.name,
        business_line: nextRule.business_line,
        old_index: oldRule.order_index,
        new_index: nextRule.order_index,
      });
    }
  }

  return { added, removed, modified, reordered };
}

/** 差异分组顺序：新增 → 删除 → 修改 → 仅调序。 */
export const DIFF_GROUP_ORDER = ['added', 'removed', 'modified', 'reordered'] as const;

/** 分组中文名。 */
export const DIFF_GROUP_LABEL: Record<(typeof DIFF_GROUP_ORDER)[number], string> = {
  added: '新增',
  removed: '删除',
  modified: '修改',
  reordered: '仅调序',
};

/** 计算一组差异的总条数。 */
export function countDiff(result: DiffResult): number {
  return result.added.length + result.removed.length + result.modified.length + result.reordered.length;
}
