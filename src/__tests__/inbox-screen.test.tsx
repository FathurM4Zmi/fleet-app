/**
 * FRD-MOB-INBOX-01/02/04 — daftar tugas, filter status, dan penanganan gagal terima.
 */
import { render, userEvent, waitFor } from '@testing-library/react-native';

import type { Trip } from '@/data/types';

const mockAccept = jest.fn();
const mockRefetch = jest.fn();
const mockNotify = jest.fn();
let mockTrips: Trip[] = [];

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useFocusEffect: jest.fn(),
  useLocalSearchParams: () => ({}),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/hooks/useTrips', () => ({
  useTrips: () => ({
    trips: mockTrips,
    accept: mockAccept,
    reject: jest.fn(),
    refetch: mockRefetch,
  }),
}));

jest.mock('@/hooks/api/useDriverData', () => ({
  useTasks: () => ({ data: [] }),
}));

jest.mock('@/hooks/useRealtime', () => ({ useRealtime: jest.fn() }));

jest.mock('@/lib/notify', () => ({
  notify: (...args: unknown[]) => mockNotify(...args),
}));

// Mock harus terdaftar sebelum modul layar diimpor.
// eslint-disable-next-line import/first
import InboxScreen from '@/app/(app)/(tabs)/inbox';

const trip = (overrides: Partial<Trip> = {}): Trip => ({
  id: 'trip-1',
  code: 'TRP-2026-0001',
  status: 'assigned',
  origin: 'Jakarta',
  originAddress: 'Gudang Jakarta',
  destination: 'Bandung',
  destinationAddress: 'Gudang Bandung',
  shipper: 'PT Maju',
  cargo: 'Elektronik',
  cargoNote: 'Segel 001',
  weightKg: 1200,
  distanceKm: 150,
  scheduledAt: '2026-12-20T08:00:00Z',
  vehicleId: 'veh-1',
  vehiclePlate: 'B 1234 XY',
  vehicleModel: 'CDD',
  driverId: 'drv-1',
  recipient: { name: 'Pak Rudi', role: 'Kepala Gudang', initials: 'PR' },
  timeline: [],
  preTripDone: false,
  postTripDone: false,
  ...overrides,
});

describe('InboxScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockTrips = [trip(), trip({ id: 'trip-2', code: 'TRP-2026-0002', status: 'completed' })];
  });

  it('menampilkan daftar trip dan jumlah total yang dihitung', async () => {
    const { getByText } = await render(<InboxScreen />);

    expect(getByText('#TRP-2026-0001')).toBeTruthy();
    expect(getByText('#TRP-2026-0002')).toBeTruthy();
    expect(getByText('2 trip')).toBeTruthy();
  });

  it('memfilter trip selesai lewat chip status', async () => {
    const user = userEvent.setup();
    const { getAllByText, getByText, queryByText } = await render(<InboxScreen />);

    await user.press(getAllByText('Selesai')[0]);

    expect(getByText('#TRP-2026-0002')).toBeTruthy();
    expect(queryByText('#TRP-2026-0001')).toBeNull();
  });

  it('memberi tahu driver saat terima tugas gagal karena offline', async () => {
    const user = userEvent.setup();
    mockAccept.mockRejectedValue(new Error('Tidak dapat terhubung ke server.'));
    const { getByText } = await render(<InboxScreen />);

    await user.press(getByText('Terima'));

    await waitFor(() =>
      expect(mockNotify).toHaveBeenCalledWith(
        'Gagal menerima tugas',
        'Tidak dapat terhubung ke server.',
      ),
    );
  });
});
