import { render, userEvent, waitFor } from '@testing-library/react-native';

import type { TripMessageWire } from '@/lib/api/types';

const mockRefetch = jest.fn();
const mockSendMessage = jest.fn();
let mockMessages: TripMessageWire[] = [];

jest.mock('expo-router', () => ({
  router: {
    push: jest.fn(),
    back: jest.fn(),
    replace: jest.fn(),
    canGoBack: () => false,
  },
  useLocalSearchParams: () => ({ tripId: 'trip-1' }),
}));

jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock('@/hooks/useTrip', () => ({
  useTrip: () => ({
    trip: {
      id: 'trip-1',
      code: 'TRP-2026-0001',
      destination: 'Bandung',
      recipient: {
        name: 'Pak Rudi',
        role: 'Kepala Gudang',
        phone: '081200000001',
        initials: 'PR',
      },
    },
  }),
}));

jest.mock('@/hooks/api/useDriverData', () => ({
  useTripMessages: () => ({
    data: mockMessages,
    loading: false,
    error: undefined,
    refetch: mockRefetch,
  }),
}));

jest.mock('@/hooks/useRealtime', () => ({ useRealtime: jest.fn() }));

jest.mock('@/lib/api/endpoints', () => ({
  tripApi: { sendMessage: (...args: unknown[]) => mockSendMessage(...args) },
}));

// Mock harus terdaftar sebelum modul layar diimpor.
// eslint-disable-next-line import/first
import TripChatScreen from '@/app/(app)/trip/[tripId]/chat';

const serverMessage: TripMessageWire = {
  id: 'msg-1',
  tripId: 'trip-1',
  sender: 'Recipient',
  senderName: 'Pak Rudi',
  body: 'Barang sudah siap diterima di gudang.',
  sentAt: '2026-11-24T08:12:00Z',
};

/** Promise yang bisa diselesaikan manual agar keadaan optimistis bisa diperiksa. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('TripChatScreen', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockMessages = [serverMessage];
  });

  it('menampilkan pesan dari server dan kontak penerima', async () => {
    const { getAllByText, getByText } = await render(<TripChatScreen />);

    expect(getAllByText('Pak Rudi').length).toBeGreaterThan(0);
    expect(getByText('Barang sudah siap diterima di gudang.')).toBeTruthy();
  });

  it('menampilkan ajakan memulai saat percakapan kosong', async () => {
    mockMessages = [];

    const { getByText } = await render(<TripChatScreen />);

    expect(getByText(/Belum ada pesan/)).toBeTruthy();
  });

  it('menampilkan pesan optimistis lalu mengirim ke API', async () => {
    const user = userEvent.setup();
    const request = deferred<TripMessageWire>();
    mockSendMessage.mockReturnValue(request.promise);

    const { getByPlaceholderText, getByLabelText, getByText } = await render(<TripChatScreen />);

    await user.type(getByPlaceholderText('Tulis pesan…'), '  Saya sudah di gerbang.  ');
    await user.press(getByLabelText('Kirim pesan'));

    await waitFor(() => expect(mockSendMessage).toHaveBeenCalled());

    // Pesan optimistis langsung tampil sebelum server menjawab.
    expect(getByText('Saya sudah di gerbang.')).toBeTruthy();
    expect(mockSendMessage).toHaveBeenCalledWith('trip-1', 'Saya sudah di gerbang.');

    request.resolve({ ...serverMessage, id: 'msg-2', sender: 'Driver' });

    await waitFor(() => expect(mockRefetch).toHaveBeenCalled());
    expect(getByPlaceholderText('Tulis pesan…').props.value).toBe('');
  });

  it('mengembalikan teks ke kolom input saat pengiriman gagal', async () => {
    const user = userEvent.setup();
    mockSendMessage.mockRejectedValue(new Error('offline'));

    const { getByPlaceholderText, getByLabelText, getByText } = await render(<TripChatScreen />);

    await user.type(getByPlaceholderText('Tulis pesan…'), 'Halo');
    await user.press(getByLabelText('Kirim pesan'));

    await waitFor(() =>
      expect(getByText('Pesan gagal terkirim. Periksa koneksi lalu coba lagi.')).toBeTruthy(),
    );
    expect(getByPlaceholderText('Tulis pesan…').props.value).toBe('Halo');
  });
});
