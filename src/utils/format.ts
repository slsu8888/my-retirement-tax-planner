export function formatCurrency(value: number, showCents = false): string {
  if (!Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  }).format(value);
}

export function formatCompactCurrency(value: number): string {
  if (!Number.isFinite(value)) return '—';
  const abs = Math.abs(value);
  const sign = value < 0 ? '-' : '';
  if (abs >= 1_000_000) {
    return `${sign}$${(abs / 1_000_000).toFixed(2)}M`;
  }
  if (abs >= 1_000) {
    return `${sign}$${Math.round(abs / 1_000)}k`;
  }
  return formatCurrency(value);
}

export function formatPercent(rate: number, decimals = 1): string {
  if (!Number.isFinite(rate)) return '—';
  return `${(rate * 100).toFixed(decimals)}%`;
}

export function formatFilingStatusLabel(status: string): string {
  switch (status) {
    case 'single':
      return 'Single';
    case 'mfj':
      return 'Married Filing Jointly';
    case 'mfs':
      return 'Married Filing Separately';
    case 'hoh':
      return 'Head of Household';
    default:
      return status;
  }
}
