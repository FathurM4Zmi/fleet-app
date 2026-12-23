/**
 * FRD-MOB-DEF-03 — laporan kerusakan wajib foto, online langsung terkirim,
 * offline masuk antrean tanpa membuang bukti.
 */
import { render, userEvent, waitFor } from '@testing-library/react-native';

const mockReportDamage = jest.fn();
const mockUploadImage = jest.fn();
const mockEnqueue = jest.fn();
const mockCapturePhoto = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), replace: jest.fn(), back: jest.fn() },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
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
  useDamageReports: () => ({ data: [], refetch: jest.fn() }),
}));

jest.mock('@/hooks/useRealtime', () => ({ useRealtime: jest.fn() }));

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
  safetyApi: { reportDamage: (...args: unknown[]) => mockReportDamage(...args) },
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
import DamageReportScreen from '@/app/(app)/damage';

async function fillForm(
  user: ReturnType<typeof userEvent.setup>,
  screen: Awaited<ReturnType<typeof render>>,
) {
  await user.type(
    screen.getByPlaceholderText('Jelaskan kerusakan yang Anda temukan'),
    'Rem blong saat turunan',
  );
  await user.press(screen.getByText('Ambil Foto'));
  await waitFor(() => expect(screen.getByLabelText('Hapus foto 1')).toBeTruthy());
}

describe('DamageReportScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockCapturePhoto.mockResolvedValue('file:///tmp/rem.jpg');
  });

  it('mengunggah foto lalu mengirim laporan kerusakan ke server', async () => {
    const user = userEvent.setup();
    mockUploadImage.mockResolvedValue('uploads/kerusakan/rem.jpg');
    mockReportDamage.mockResolvedValue({ id: 'dmg-1' });
    const screen = await render(<DamageReportScreen />);

    await fillForm(user, screen);
    await user.press(screen.getByText('Kirim Laporan'));

    await waitFor(() => expect(mockReportDamage).toHaveBeenCalledTimes(1));
    expect(mockUploadImage).toHaveBeenCalledWith('file:///tmp/rem.jpg', 'kerusakan');
    expect(mockReportDamage).toHaveBeenCalledWith({
      vehicleId: 'veh-1',
      category: 'Mesin',
      severity: 'Rendah',
      description: 'Rem blong saat turunan',
      photoPaths: ['uploads/kerusakan/rem.jpg'],
    });
    expect(mockEnqueue).not.toHaveBeenCalled();
    expect(screen.getByText('Laporan terkirim ke tim teknis')).toBeTruthy();
  });

  it('offline: laporan masuk antrean dengan URI foto lokal', async () => {
    const user = userEvent.setup();
    mockUploadImage.mockRejectedValue(new ApiError(0, 'Network request failed'));
    mockEnqueue.mockResolvedValue(undefined);
    const screen = await render(<DamageReportScreen />);

    await fillForm(user, screen);
    await user.press(screen.getByText('Kirim Laporan'));

    await waitFor(() => expect(mockEnqueue).toHaveBeenCalledTimes(1));
    const queued = mockEnqueue.mock.calls[0][0];
    expect(queued).toMatchObject({
      kind: 'damage',
      path: '/api/driver/damage',
      method: 'POST',
    });
    expect(queued.body.photoPaths).toEqual(['file:///tmp/rem.jpg']);
    expect(screen.getByText('Laporan terkirim ke tim teknis')).toBeTruthy();
  });
});
