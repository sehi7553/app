export function formatNum(value: number) {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.round(value * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

export function formatServings(value: number) {
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}
