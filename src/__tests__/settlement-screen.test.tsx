/**
 * FRD-MOB-SET-01/02 — ringkasan settlement dari server, slip per periode, dan
 * keadaan saat server tidak dapat dihubungi.
 */
import { render, userEvent, waitFor } from '@testing-library/react-native';

import type { Settlement as SettlementWire } from '@/lib/api/types';

const mockSlip = jest.fn();
let mockQuery: { data?: SettlementWire; error?: { message: string } };

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/hooks/useRealtime', () => ({ useRealtime: jest.fn() }));

jest.mock('@/hooks/api/useDriverData', () => ({
  useSettlement: () => mockQuery,
}));

jest.mock('@/lib/api/endpoints', () => ({
  settlementApi: { slip: (...args: unknown[]) => mockSlip(...args) },
}));

jest.mock('@/lib/settlement', () => ({
  downloadSettlementPdf: jest.fn(),
}));

// Mock harus terdaftar sebelum modul layar diimpor.
// eslint-disable-next-line import/first
import SettlementScreen from '@/app/(app)/settlement';

const settlement: SettlementWire = {
  amount: 1_250_000,
  tripCount: 3,
  status: 'Approved',
  periods: [
    { key: '2026-12', label: 'Des 2026', amount: 1_250_000, status: 'Approved' },
    { key: '2026-11', label: 'Nov 2026', amount: 900_000, status: 'Paid' },
  ],
  lines: [
    { key: 'line-1', destination: 'Bandung', meta: 'TRP-2026-0001', amount: 500_000 },
  ],
  steps: [],
};

describe('SettlementScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockQuery = { data: settlement };
  });

  it('menampilkan ringkasan settlement dan membuka slip periode berjalan', async () => {
    const user = userEvent.setup();
    mockSlip.mockResolvedValue({
      slipNumber: 'SLP-001',
      periodKey: '2026-12',
      periodLabel: 'Des 2026',
      driverName: 'Budi',
      status: 'Approved',
      totalAmount: 1_250_000,
      tripCount: 3,
      ratePerKm: 5_000,
      periodStart: '2026-12-01T00:00:00Z',
      periodEnd: '2026-12-31T23:59:59Z',
      lines: [],
      generatedAt: '2026-12-20T08:00:00Z',
    });
    const screen = await render(<SettlementScreen />);

    expect(screen.getByText('Bandung')).toBeTruthy();
    expect(screen.getByText('3 trip selesai')).toBeTruthy();

    await user.press(screen.getByText('Lihat Slip'));

    await waitFor(() => expect(mockSlip).toHaveBeenCalledWith('2026-12'));
    await waitFor(() => expect(screen.getByText('SLP-001 • Des 2026')).toBeTruthy());
  });

  it('offline: menampilkan pesan koneksi saat data settlement belum tersedia', async () => {
    mockQuery = { error: { message: 'Tidak dapat terhubung ke server.' } };
    const screen = await render(<SettlementScreen />);

    expect(screen.getByText('Settlement belum tersedia')).toBeTruthy();
    expect(screen.getByText('Tidak dapat terhubung ke server.')).toBeTruthy();
  });
});
