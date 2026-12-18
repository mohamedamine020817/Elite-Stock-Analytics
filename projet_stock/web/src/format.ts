export const formatTnd = (value: number, decimals = 0) =>
  `${new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value)} TND`;

export const formatNumber = (value: number, decimals = 0) =>
  new Intl.NumberFormat('fr-FR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);

export const formatMonth = (value: string) =>
  new Intl.DateTimeFormat('fr-FR', { month: 'short' }).format(new Date(`${value}-01T00:00:00`));

export function downloadCsv<T extends object>(filename: string, rows: T[], columns: Array<{ key: keyof T; label: string }>) {
  const escape = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
  const content = [
    columns.map(({ label }) => escape(label)).join(';'),
    ...rows.map((row) => columns.map(({ key }) => escape(row[key])).join(';')),
  ].join('\r\n');
  const blob = new Blob([`\uFEFF${content}`], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
