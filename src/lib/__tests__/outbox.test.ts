import { ApiError } from '@/lib/api/client';
import {
  enqueue,
  flushOutbox,
  getOutbox,
  loadOutbox,
} from '@/lib/offline/queue';

const mockApiRequest = jest.fn();
const mockUploadImage = jest.fn();

jest.mock('@react-native-async-storage/async-storage', () =>
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

jest.mock('@/lib/upload', () => ({
  isLocalUri: (uri: string) => /^(file:|content:|ph:|assets-library:|blob:|data:image\/)/i.test(uri),
  uploadImage: (...args: unknown[]) => mockUploadImage(...args),
}));

jest.mock('@/lib/api/client', () => {
  class MockApiError extends Error {
    readonly status: number;

    constructor(status: number, message = 'request failed') {
      super(message);
      this.name = 'ApiError';
      this.status = status;
    }
  }

  return {
    apiRequest: (...args: unknown[]) => mockApiRequest(...args),
    ApiError: MockApiError,
  };
});

const apiError = (status: number, message?: string) =>
  new (ApiError as unknown as new (status: number, message?: string) => Error)(status, message);

const dvir = (label: string) => ({
  kind: 'dvir' as const,
  label,
  path: '/api/driver/dvir',
  method: 'POST' as const,
  body: { label },
});

describe('offline outbox', () => {
  beforeEach(async () => {
    jest.useFakeTimers({ now: new Date('2026-01-01T08:00:00.000Z') });
    mockApiRequest.mockReset();
    mockUploadImage.mockReset();
    await loadOutbox();
    // Drain anything left over from a previous test with a healthy server.
    if (getOutbox().length > 0) {
      mockApiRequest.mockResolvedValue(undefined);
      await flushOutbox();
    }
    mockApiRequest.mockReset();
    mockUploadImage.mockReset();
  });

  afterEach(() => {
    jest.useRealTimers();
  });

  it('queues an item and persists it for later sync', async () => {
    await enqueue(dvir('DVIR Pre-Trip'));

    expect(getOutbox()).toHaveLength(1);
    expect(getOutbox()[0].attempts).toBe(0);
    expect(getOutbox()[0].label).toBe('DVIR Pre-Trip');
  });

  it('sends queued items oldest-first and clears them on success', async () => {
    mockApiRequest.mockResolvedValue(undefined);

    await enqueue(dvir('first'));
    jest.setSystemTime(new Date('2026-01-01T08:05:00.000Z'));
    await enqueue(dvir('second'));

    const pending = await flushOutbox();

    expect(pending).toBe(0);
    expect(mockApiRequest).toHaveBeenCalledTimes(2);
    expect(mockApiRequest.mock.calls.map((call) => (call[1] as any).body.label)).toEqual([
      'first',
      'second',
    ]);
    expect(getOutbox()).toHaveLength(0);
  });

  it('keeps the item and counts the attempt when the network is down', async () => {
    mockApiRequest.mockRejectedValue(apiError(0, 'Network request failed'));

    await enqueue(dvir('offline'));

    const pending = await flushOutbox();

    expect(pending).toBe(1);
    expect(getOutbox()[0].attempts).toBe(1);
    expect(getOutbox()[0].lastError).toBe('Network request failed');
  });

  it('drops an item the server rejects with a validation error', async () => {
    mockApiRequest.mockRejectedValue(apiError(422, 'invalid payload'));

    await enqueue(dvir('bad'));

    const pending = await flushOutbox();

    expect(pending).toBe(0);
    expect(getOutbox()).toHaveLength(0);
  });

  it('keeps evidence when the session expired and stops the pass', async () => {
    mockApiRequest.mockRejectedValue(apiError(401, 'Sesi berakhir'));

    await enqueue(dvir('needs-login'));
    jest.setSystemTime(new Date('2026-01-01T08:10:00.000Z'));
    await enqueue(dvir('queued-after'));

    const pending = await flushOutbox();

    expect(pending).toBe(2);
    expect(mockApiRequest).toHaveBeenCalledTimes(1);
    expect(getOutbox().some((item) => item.lastError === 'Sesi berakhir')).toBe(true);
  });

  it('drops an item after the maximum number of retries', async () => {
    mockApiRequest.mockRejectedValue(apiError(503, 'server down'));

    await enqueue(dvir('flaky'));

    for (let pass = 0; pass < 5; pass += 1) {
      await flushOutbox();
    }

    expect(getOutbox()).toHaveLength(0);
  });

  it('uploads local evidence before replaying the request', async () => {
    mockApiRequest.mockResolvedValue(undefined);
    mockUploadImage.mockImplementation(async (uri: string) => `uploads/${uri.split('/').pop()}`);

    await enqueue({
      kind: 'pod',
      label: 'POD',
      path: '/api/driver/tasks/1/pod',
      method: 'POST',
      body: { photoPath: 'file:///tmp/a.jpg', signaturePath: 'uploads/ttd/x.png' },
    });

    await flushOutbox();

    const body = mockApiRequest.mock.calls[0][1].body;
    expect(body.photoPath).toBe('uploads/a.jpg');
    expect(body.signaturePath).toBe('uploads/ttd/x.png');
    expect(mockUploadImage).toHaveBeenCalledTimes(1);
  });

  it('uploads DVIR checklist photos and keeps photoPaths in sync', async () => {
    mockApiRequest.mockResolvedValue(undefined);
    mockUploadImage.mockResolvedValue('uploads/dvir/lampu.jpg');

    await enqueue({
      kind: 'dvir',
      label: 'DVIR',
      path: '/api/driver/dvir',
      method: 'POST',
      body: {
        photoPaths: ['file:///tmp/lampu.jpg'],
        checklistJson: JSON.stringify([
          { id: 'lampu', result: 'fail', photoPath: 'file:///tmp/lampu.jpg' },
        ]),
      },
    });

    await flushOutbox();

    const body = mockApiRequest.mock.calls[0][1].body;
    expect(JSON.parse(body.checklistJson)[0].photoPath).toBe('uploads/dvir/lampu.jpg');
    expect(body.photoPaths).toEqual(['uploads/dvir/lampu.jpg']);
    expect(mockUploadImage).toHaveBeenCalledTimes(1);
  });

  it('runs the prelude first and tolerates an already-started task', async () => {
    mockApiRequest.mockRejectedValueOnce(apiError(409, 'already started'));
    mockApiRequest.mockResolvedValueOnce(undefined);

    await enqueue({
      kind: 'pod',
      label: 'POD',
      path: '/api/driver/tasks/1/pod',
      method: 'POST',
      body: { photoPath: 'uploads/pod/a.jpg' },
      prelude: { path: '/api/driver/tasks/1/start', method: 'POST', body: null },
    });

    const pending = await flushOutbox();

    expect(pending).toBe(0);
    expect(mockApiRequest.mock.calls[0][0]).toBe('/api/driver/tasks/1/start');
    expect(mockApiRequest.mock.calls[1][0]).toBe('/api/driver/tasks/1/pod');
  });
});
