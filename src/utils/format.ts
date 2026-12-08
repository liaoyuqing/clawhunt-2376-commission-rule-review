/** 展示层格式化工具：金额一律以「分」存整数，展示时换算为元。 */

/** 分 → 元字符串，保留两位小数。 */
export function centsToYuan(cents: number): string {
  return (cents / 100).toFixed(2);
}

/** 带正负号的金额差（分 → 元），例如 +1,234.00。 */
export function formatSignedCents(cents: number): string {
  const yuan = cents / 100;
  const sign = yuan > 0 ? '+' : yuan < 0 ? '-' : '';
  return sign + Math.abs(yuan).toLocaleString('zh-CN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

/** 万分比 → 百分比字符串，例如 350 → 3.50%。 */
export function formatRate(rate: number): string {
  return (rate / 100).toFixed(2) + '%';
}

/** 折扣系数 → 百分比字符串，例如 0.92 → 92.00%。 */
export function formatFactor(factor: number): string {
  return (factor * 100).toFixed(2) + '%';
}

/** 空值统一显示为破折号，避免把「未填写」误判成「未改动」。 */
export function displayValue(value: string | number | null | undefined): string {
  if (value === null || value === undefined || value === '') return '—';
  return String(value);
}
