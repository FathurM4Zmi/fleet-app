/**
 * FRD-MOB-FUEL-01/03 — catat BBM online dan antre offline dengan foto struk lokal.
 */
import { render, userEvent, waitFor } from '@testing-library/react-native';

const mockSubmit = jest.fn();
const mockUploadImage = jest.fn();
const mockEnqueue = jest.fn();
const mockCapturePhoto = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
}));

jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: jest.fn(),
  getCurrentPositionAsync: jest.fn(),
  Accuracy: { Balanced: 2 },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/components/MapCanvas', () => ({
  MapCanvas: () => null,
}));

jest.mock('@/hooks/useTrips', () => ({
  useTrips: () => ({ nextTrip: undefined }),
}));

jest.mock('@/hooks/api/useDriverData', () => ({
  useVehicle: () => ({
    data: {
      vehicleId: 'veh-1',
      plate: 'B 1234 XY',
      model: 'CDD',
      year: 2024,
      odometerKm: 150_000,
      status: 'Active',
      fuelType: 'Solar',
      transmission: 'Manual',
      capacityKg: 2500,
      healthScore: 90,
      healthNote: 'Baik',
      specs: [],
    },
  }),
  useFuelStations: () => ({ data: [] }),
}));

jest.mock('@/lib/api/client', () => {
  class ApiError extends Error {
    readonly status: number;
    constructor(status: number, message = 'request failed') {
      super(message);
      this.name = 'ApiError';
      this.status = status;
    }
    get isNetworkError() {
      return this.status === 0;
    }
  }
  return { ApiError };
});

jest.mock('@/lib/api/endpoints', () => ({
  fuelApi: { submit: (...args: unknown[]) => mockSubmit(...args) },
}));

jest.mock('@/lib/upload', () => ({
  isLocalUri: (uri: string) => /^(file:|content:|blob:|data:image\/)/i.test(uri),
  uploadImage: (...args: unknown[]) => mockUploadImage(...args),
}));

jest.mock('@/lib/offline/queue', () => ({
  enqueue: (...args: unknown[]) => mockEnqueue(...args),
}));

jest.mock('@/lib/photo', () => ({
  capturePhoto: () => mockCapturePhoto(),
}));

// Mock harus terdaftar sebelum modul layar diimpor.
// eslint-disable-next-line import/first
import { ApiError } from '@/lib/api/client';
// eslint-disable-next-line import/first
import FuelLogScreen from '@/app/(app)/fuel';

async function fillReceipt(user: ReturnType<typeof userEvent.setup>, screen: Awaited<ReturnType<typeof render>>) {
  await user.press(screen.getByText('Ketuk untuk Ambil Foto'));
  await waitFor(() => expect(screen.getByLabelText('Hapus foto struk')).toBeTruthy());
}

describe('FuelLogScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCapturePhoto.mockResolvedValue('file:///tmp/struk.jpg');
  });

  it('mengunggah struk lalu menyimpan catatan BBM ke server', async () => {
    const user = userEvent.setup();
    mockUploadImage.mockResolvedValue('uploads/bbm/struk.jpg');
    mockSubmit.mockResolvedValue({ id: 'fuel-1' });
    const screen = await render(<FuelLogScreen />);

    await fillReceipt(user, screen);
    await user.press(screen.getByText('Simpan Catatan'));

    await waitFor(() => expect(mockSubmit).toHaveBeenCalledTimes(1));
    expect(mockUploadImage).toHaveBeenCalledWith('file:///tmp/struk.jpg', 'bbm');
    expect(mockSubmit).toHaveBeenCalledWith(
      expect.objectContaining({
        vehicleId: 'veh-1',
        liters: 45,
        amount: 45 * 14500,
        odometerKm: 150_000,
        receiptPath: 'uploads/bbm/struk.jpg',
      }),
    );
    expect(mockEnqueue).not.toHaveBeenCalled();
    expect(screen.getByText('Catatan BBM tersimpan.')).toBeTruthy();
  });

  it('offline: struk tetap lokal dan catatan masuk antrean', async () => {
    const user = userEvent.setup();
    mockUploadImage.mockRejectedValue(new ApiError(0, 'Network request failed'));
    mockEnqueue.mockResolvedValue(undefined);
    const screen = await render(<FuelLogScreen />);

    await fillReceipt(user, screen);
    await user.press(screen.getByText('Simpan Catatan'));

    await waitFor(() => expect(mockEnqueue).toHaveBeenCalledTimes(1));
    const queued = mockEnqueue.mock.calls[0][0];
    expect(queued).toMatchObject({
      kind: 'fuel',
      path: '/api/driver/fuel',
      method: 'POST',
    });
    expect(queued.body.receiptPath).toBe('file:///tmp/struk.jpg');
    expect(screen.getByText('Catatan BBM tersimpan.')).toBeTruthy();
  });
});
