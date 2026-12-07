/**
 * FRD-MOB-INBOX-04 / TRIPEXEC-04 — antrean offline dikirim ulang otomatis saat
 * koneksi kembali atau app dibuka lagi, tanpa aksi manual driver.
 */
import { act, render } from '@testing-library/react-native';
import { AppState } from 'react-native';

const mockFlush = jest.fn(async () => 0);

jest.mock('@/lib/offline/queue', () => ({
  flushOutbox: () => mockFlush(),
  getOutbox: () => [],
  loadOutbox: async () => [],
  subscribeOutbox: () => () => undefined,
}));

jest.mock('@react-native-community/netinfo', () => ({
  __esModule: true,
  default: { addEventListener: jest.fn(() => () => undefined) },
}));

// eslint-disable-next-line import/first
import NetInfo from '@react-native-community/netinfo';
// eslint-disable-next-line import/first
import { useOutbox } from '@/hooks/useOutbox';

let appStateHandler: ((state: string) => void) | undefined;

function Probe() {
  useOutbox();
  return null;
}

const netInfoListener = () =>
  (NetInfo.addEventListener as unknown as jest.Mock).mock.calls[0][0] as (state: {
    isConnected: boolean | null;
  }) => void;

describe('useOutbox', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    appStateHandler = undefined;
    jest
      .spyOn(AppState, 'addEventListener')
      .mockImplementation(((type: string, handler: (state: string) => void) => {
        if (type === 'change') appStateHandler = handler;
        return { remove: jest.fn() };
      }) as unknown as typeof AppState.addEventListener);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('mengirim antrean sekali saat app dibuka', async () => {
    await render(<Probe />);

    await act(async () => undefined);

    expect(mockFlush).toHaveBeenCalledTimes(1);
  });

  it('mengirim ulang otomatis ketika koneksi kembali', async () => {
    await render(<Probe />);
    await act(async () => undefined);
    mockFlush.mockClear();

    await act(async () => {
      netInfoListener()({ isConnected: true });
    });

    expect(mockFlush).toHaveBeenCalledTimes(1);
  });

  it('tidak mengirim apa pun saat perangkat offline', async () => {
    await render(<Probe />);
    await act(async () => undefined);
    mockFlush.mockClear();

    await act(async () => {
      netInfoListener()({ isConnected: false });
    });

    expect(mockFlush).not.toHaveBeenCalled();
  });

  it('mengirim ulang saat app kembali ke foreground', async () => {
    await render(<Probe />);
    await act(async () => undefined);
    mockFlush.mockClear();

    await act(async () => {
      appStateHandler?.('active');
    });

    expect(mockFlush).toHaveBeenCalledTimes(1);
  });

  it('mengabaikan state background', async () => {
    await render(<Probe />);
    await act(async () => undefined);
    mockFlush.mockClear();

    await act(async () => {
      appStateHandler?.('background');
    });

    expect(mockFlush).not.toHaveBeenCalled();
  });
});
