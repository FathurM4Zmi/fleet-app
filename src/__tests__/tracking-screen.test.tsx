/**
 * FRD-MOB-TRK-01..04 — layar Posisi Trip: telemetri server, sisa jarak GPS,
 * dan peringatan saat sinyal kendaraan terputus.
 */
import { render } from '@testing-library/react-native';

let mockTracking: { data?: unknown; error?: { message: string } };
let mockCoords: { latitude: number; longitude: number } | null = null;

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
  useLocalSearchParams: () => ({ tripId: 'trip-1' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/components/MapCanvas', () => ({
  MapCanvas: () => null,
}));

jest.mock('@/hooks/useLiveLocation', () => ({
  useLiveLocation: () => ({ coords: mockCoords }),
}));

jest.mock('@/hooks/useTrip', () => ({
  useTrip: () => ({
    trip: {
      id: 'trip-1',
      code: 'TRP-2026-0001',
      status: 'in_progress',
      destination: 'Bandung',
      distanceKm: 100,
      scheduledAt: '2026-12-20T08:00:00Z',
      timeline: [
        {
          id: 'started',
          label: 'Mulai perjalanan',
          at: new Date(Date.now() - 10 * 60_000).toISOString(),
          done: true,
        },
      ],
    },
    vehicle: { model: 'CDD', plate: 'B 1234 XY' },
  }),
}));

jest.mock('@/hooks/useTripRoutePlan', () => ({
  useTripRoutePlan: () => ({ points: [] }),
}));

jest.mock('@/hooks/useRealtime', () => ({ useRealtime: jest.fn() }));

jest.mock('@/hooks/api/useDriverData', () => ({
  useTripTracking: () => mockTracking,
}));

jest.mock('@/lib/api/endpoints', () => ({
  tripOpsApi: { reportPosition: jest.fn().mockResolvedValue(undefined) },
}));

// Mock harus terdaftar sebelum modul layar diimpor.
// eslint-disable-next-line import/first
import TripRouteScreen from '@/app/(app)/trip/[tripId]/route';

describe('TripRouteScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCoords = null;
    mockTracking = {
      data: {
        tripId: 'trip-1',
        vehicleId: 'veh-1',
        latitude: -6.2,
        longitude: 106.8,
        speed: 40,
        lastSeenAt: new Date().toISOString(),
        isLive: true,
        trail: [
          { latitude: -6.2, longitude: 106.8, speed: 40, at: new Date().toISOString() },
        ],
        fuelLevelPct: 75,
        ignitionOn: true,
      },
    };
  });

  it('menampilkan telemetri dan sisa jarak dari jejak GPS', async () => {
    const screen = await render(<TripRouteScreen />);

    expect(screen.getByText('Posisi Trip')).toBeTruthy();
    expect(screen.getAllByText('40 km/h').length).toBeGreaterThan(0);
    expect(screen.getByText('75%')).toBeTruthy();
    expect(screen.getByText('Menyala')).toBeTruthy();
    expect(screen.getByText('GPS AKTIF')).toBeTruthy();
  });

  it('offline: menandai sinyal terputus dan koordinat belum tersedia', async () => {
    mockTracking = {
      data: {
        tripId: 'trip-1',
        vehicleId: 'veh-1',
        latitude: null,
        longitude: null,
        speed: 0,
        lastSeenAt: new Date(Date.now() - 20 * 60_000).toISOString(),
        isLive: false,
        trail: [],
        fuelLevelPct: null,
        ignitionOn: null,
      },
      error: { message: 'Tidak dapat terhubung ke server.' },
    };
    const screen = await render(<TripRouteScreen />);

    expect(screen.getByText(/Sinyal kendaraan terputus selama/)).toBeTruthy();
    expect(screen.getByText('Koordinat belum tersedia')).toBeTruthy();
    expect(screen.getByText('Tidak dapat terhubung ke server.')).toBeTruthy();
    expect(screen.getAllByText('Tidak tersedia').length).toBe(2);
  });
});
