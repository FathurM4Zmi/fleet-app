import { render, userEvent, waitFor } from '@testing-library/react-native';

import { ApiError } from '@/lib/api/client';

const mockLoginWithPin = jest.fn();

jest.mock('expo-router', () => ({
  router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canGoBack: () => false },
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { fetch: async () => ({ isConnected: true }) },
}));

jest.mock('@/store/auth', () => ({
  useAuth: () => ({ loginWithPin: mockLoginWithPin }),
}));

// Mock harus terdaftar sebelum modul layar diimpor.
// eslint-disable-next-line import/first
import LoginScreen from '@/app/(auth)/login';

const PHONE = '081234567001';

async function fillAndSubmit(user: ReturnType<typeof userEvent.setup>, pin = '000000') {
  const screen = await render(<LoginScreen />);
  await user.type(screen.getByPlaceholderText('Nomor HP terdaftar'), PHONE);
  await user.type(screen.getByLabelText('Masukkan PIN'), pin);
  return screen;
}

describe('LoginScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('memanggil login dengan nomor HP dan PIN 6 digit', async () => {
    mockLoginWithPin.mockResolvedValue(undefined);
    const user = userEvent.setup();

    await fillAndSubmit(user, '123456');

    await waitFor(() => expect(mockLoginWithPin).toHaveBeenCalledWith(PHONE, '123456'));
  });

  it('mengunci setelah 5 PIN salah (FRD-MOB-LOGIN-03)', async () => {
    mockLoginWithPin.mockRejectedValue(new ApiError(401, 'Kredensial tidak cocok.'));
    const user = userEvent.setup();

    const screen = await fillAndSubmit(user);

    for (let attempt = 1; attempt <= 5; attempt += 1) {
      if (attempt > 1) {
        await user.type(screen.getByLabelText('Masukkan PIN'), '000000');
      }
      await waitFor(() => expect(mockLoginWithPin).toHaveBeenCalledTimes(attempt));
    }

    expect(screen.getByText('Akun terkunci')).toBeTruthy();
    expect(screen.getByText(/Sisa 0/)).toBeTruthy();
  });

  it('menampilkan pesan lisensi saat server menolak karena SIM kedaluwarsa', async () => {
    mockLoginWithPin.mockRejectedValue(new ApiError(401, 'SIM driver kedaluwarsa.'));
    const user = userEvent.setup();

    const screen = await fillAndSubmit(user);

    await waitFor(() =>
      expect(screen.getByText(/SIM Anda telah kedaluwarsa/)).toBeTruthy(),
    );
  });

  it('tidak mengurangi kesempatan saat perangkat offline', async () => {
    mockLoginWithPin.mockRejectedValue(new ApiError(0, 'Tidak dapat terhubung ke server.'));
    const user = userEvent.setup();

    const screen = await fillAndSubmit(user);

    await waitFor(() => expect(screen.getByText('Koneksi gagal')).toBeTruthy());
    expect(screen.getByText(/Sisa 5/)).toBeTruthy();
  });
});
