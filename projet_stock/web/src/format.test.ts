import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadCsv, formatTnd } from './format';

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('formatTnd', () => {
  it('formats Tunisian dinars with French thousands separators', () => {
    expect(formatTnd(1727363)).toBe('1 727 363 TND');
  });

  it('creates a downloadable CSV and revokes its object URL after the click', () => {
    const createObjectURL = vi.fn(() => 'blob:csv-test');
    const revokeObjectURL = vi.fn();
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
    vi.useFakeTimers();

    downloadCsv('ventes.csv', [{ mois: '2025-01', ca: 1234 }], [
      { key: 'mois', label: 'Mois' },
      { key: 'ca', label: 'Chiffre d’affaires' },
    ]);

    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1000);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:csv-test');
  });
});
