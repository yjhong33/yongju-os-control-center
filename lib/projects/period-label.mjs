/** Language-neutral duration badge; arbitrary lengths keep their exact day count. */
export function periodLabel(days) {
  if (!Number.isInteger(days) || days < 1) return null;
  if (days === 30) return '30D';
  const years = Math.round(days / 365.2425);
  if (years >= 1 && Math.abs(days - years * 365.2425) <= 2) return `${years}Y`;
  const months = Math.round(days / 30.4375);
  if (months >= 2 && Math.abs(days - months * 30.4375) <= 3) return `${months}M`;
  return `${days}D`;
}
