/**
 * FRD-MOB-POD-01/03 — bukti foto + tanda tangan wajib, payload berisi geo dan
 * timestamp, dan POD offline masuk antrean beserta prelude start task.
 */
/* eslint-disable react-hooks/globals -- probe test menangkap hasil hook untuk diassert */
import { act, render, waitFor } from '@testing-library/react-native';

const mockList = jest.fn();
const mockStart = jest.fn();
const mockDeliver = jest.fn();
const mockEnqueue = jest.fn();
const mockUploadImage = jest.fn();
const mockPosition = jest.fn();

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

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
  taskApi: {
    list: (...args: unknown[]) => mockList(...args),
    start: (...args: unknown[]) => mockStart(...args),
    deliver: (...args: unknown[]) => mockDeliver(...args),
  },
}));

jest.mock('@/lib/upload', () => ({
  isLocalUri: (uri: string) => /^(file:|content:|ph:|assets-library:|blob:|data:image\/)/i.test(uri),
  uploadImage: (...args: unknown[]) => mockUploadImage(...args),
}));

jest.mock('@/lib/offline/queue', () => ({
  enqueue: (...args: unknown[]) => mockEnqueue(...args),
}));

jest.mock('@/lib/geo', () => ({
  currentPosition: () => mockPosition(),
}));

// eslint-disable-next-line import/first
import { ApiError } from '@/lib/api/client';
// eslint-disable-next-line import/first
import { usePodForm } from '@/hooks/usePodForm';
// eslint-disable-next-line import/first
import { AppStoreProvider } from '@/store/app';

const TRIP = 'trip-1';

type PodHook = ReturnType<typeof usePodForm>;
let hook: PodHook;

function Probe() {
  hook = usePodForm(TRIP);
  return null;
}

const task = (overrides: Record<string, unknown> = {}) => ({
  id: 'task-1',
  tripId: TRIP,
  customerName: 'Bu Ratna',
  customerPhone: '081200000000',
  address: 'Gudang Bogor',
  scheduledDate: '2026-11-26T08:00:00Z',
  status: 'Assigned',
  deliveredAt: null,
  podPhotoPath: null,
  podSignaturePath: null,
  podNotes: null,
  podLatitude: null,
  podLongitude: null,
  podCapturedAt: null,
  ...overrides,
});

const draft = {
  photoUris: ['file:///tmp/pod.jpg'],
  signatureUri: 'data:image/png;base64,AAAA',
  recipientName: 'Bu Ratna',
  scannedCode: 'DO-123',
};

async function setup() {
  mockList.mockResolvedValue([task()]);
  await render(
    <AppStoreProvider>
      <Probe />
    </AppStoreProvider>,
  );
  await waitFor(() => expect(hook.task).toBeTruthy());
}

describe('usePodForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockPosition.mockResolvedValue({ lat: -6.2, lng: 106.8 });
  });

  it('mengunggah foto & tanda tangan lalu mengirim POD dengan geo dan timestamp', async () => {
    mockUploadImage
      .mockResolvedValueOnce('uploads/pod/pod.jpg')
      .mockResolvedValueOnce('uploads/ttd/sig.png');
    mockStart.mockResolvedValue(undefined);
    mockDeliver.mockResolvedValue(undefined);
    await setup();

    await act(async () => {
      await hook.save(draft);
    });

    expect(mockStart).toHaveBeenCalledWith('task-1');
    const [taskId, payload] = mockDeliver.mock.calls[0];
    expect(taskId).toBe('task-1');
    expect(payload).toMatchObject({
      photoPath: 'uploads/pod/pod.jpg',
      signaturePath: 'uploads/ttd/sig.png',
      latitude: -6.2,
      longitude: 106.8,
    });
    expect(payload.notes).toContain('Bu Ratna');
    expect(payload.notes).toContain('DO-123');
    expect(Number.isNaN(Date.parse(payload.capturedAt))).toBe(false);
    expect(mockEnqueue).not.toHaveBeenCalled();
    expect(hook.pod?.photoUris).toEqual(['uploads/pod/pod.jpg']);
    expect(hook.pod?.hasSignature).toBe(true);
  });

  it('POD offline masuk antrean dengan prelude start task (POD-03)', async () => {
    mockUploadImage
      .mockResolvedValueOnce('uploads/pod/pod.jpg')
      .mockResolvedValueOnce('uploads/ttd/sig.png');
    mockStart.mockResolvedValue(undefined);
    mockDeliver.mockRejectedValue(new ApiError(0, 'Network request failed'));
    mockEnqueue.mockResolvedValue(undefined);
    await setup();

    await act(async () => {
      await hook.save(draft);
    });

    expect(mockEnqueue).toHaveBeenCalledTimes(1);
    const queued = mockEnqueue.mock.calls[0][0];
    expect(queued).toMatchObject({
      kind: 'pod',
      path: '/api/driver/tasks/task-1/pod',
      method: 'POST',
      prelude: { path: '/api/driver/tasks/task-1/start', method: 'POST', body: null },
    });
    expect(queued.body.photoPath).toBe('uploads/pod/pod.jpg');
  });

  it('tanpa prelude saat task sudah dimulai', async () => {
    mockList.mockResolvedValue([task({ status: 'InProgress' })]);
    mockUploadImage
      .mockResolvedValueOnce('uploads/pod/pod.jpg')
      .mockResolvedValueOnce('uploads/ttd/sig.png');
    mockDeliver.mockRejectedValue(new ApiError(0, 'Network request failed'));
    mockEnqueue.mockResolvedValue(undefined);
    await render(
      <AppStoreProvider>
        <Probe />
      </AppStoreProvider>,
    );
    await waitFor(() => expect(hook.task?.status).toBe('InProgress'));

    await act(async () => {
      await hook.save(draft);
    });

    expect(mockStart).not.toHaveBeenCalled();
    expect(mockEnqueue.mock.calls[0][0].prelude).toBeUndefined();
  });

  it('error server tidak diantrekan dan diteruskan ke pemanggil', async () => {
    mockUploadImage
      .mockResolvedValueOnce('uploads/pod/pod.jpg')
      .mockResolvedValueOnce('uploads/ttd/sig.png');
    mockStart.mockResolvedValue(undefined);
    mockDeliver.mockRejectedValue(new ApiError(422, 'POD tidak valid'));
    await setup();

    let caught: unknown;
    await act(async () => {
      try {
        await hook.save(draft);
      } catch (error) {
        caught = error;
      }
    });

    expect(caught).toBeInstanceOf(ApiError);
    expect(mockEnqueue).not.toHaveBeenCalled();
  });

  it('menolak menyimpan saat task pengiriman belum tersedia', async () => {
    mockList.mockResolvedValue([]);
    await render(
      <AppStoreProvider>
        <Probe />
      </AppStoreProvider>,
    );
    await waitFor(() => expect(hook.loading).toBe(false));

    await expect(
      act(async () => {
        await hook.save(draft);
      }),
    ).rejects.toThrow('Task pengiriman untuk trip ini belum tersedia.');
  });
});
