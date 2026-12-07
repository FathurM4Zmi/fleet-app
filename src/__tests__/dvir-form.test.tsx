/**
 * FRD-MOB-DVIR-01/02/04 — checklist pre-trip: item gagal wajib foto, payload
 * lengkap terkirim, dan submit offline masuk antrean tanpa membuang bukti.
 */
/* eslint-disable react-hooks/globals -- probe test menangkap hasil hook untuk diassert */
import { act, render } from '@testing-library/react-native';

const mockSubmit = jest.fn();
const mockEnqueue = jest.fn();
const mockUploadImage = jest.fn();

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
  dvirApi: { submit: (...args: unknown[]) => mockSubmit(...args) },
}));

jest.mock('@/lib/upload', () => ({
  isLocalUri: (uri: string) => /^(file:|content:|ph:|assets-library:|blob:|data:image\/)/i.test(uri),
  uploadImage: (...args: unknown[]) => mockUploadImage(...args),
}));

jest.mock('@/lib/offline/queue', () => ({
  enqueue: (...args: unknown[]) => mockEnqueue(...args),
}));

// eslint-disable-next-line import/first
import { ApiError } from '@/lib/api/client';
// eslint-disable-next-line import/first
import { useDvirForm } from '@/hooks/useDvirForm';
// eslint-disable-next-line import/first
import { AppStoreProvider } from '@/store/app';

const TRIP = 'trip-1';

type DvirHook = ReturnType<typeof useDvirForm>;
let hook: DvirHook;

function Probe() {
  hook = useDvirForm(TRIP, 'pre');
  return null;
}

async function setup(): Promise<DvirHook> {
  await render(
    <AppStoreProvider>
      <Probe />
    </AppStoreProvider>,
  );
  await act(async () => {
    hook.start();
  });
  return hook;
}

/** Jawab semua item dengan hasil tertentu, kecuali id yang disebut. */
async function answerAll(
  current: DvirHook,
  value: 'pass' | 'fail',
  except: Record<string, 'pass' | 'fail'> = {},
) {
  await act(async () => {
    current.items.forEach((item) => {
      current.setResult(item.id, except[item.id] ?? value);
    });
  });
}

describe('useDvirForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('memuat checklist pre-trip dan menahan submit sampai semua item dijawab', async () => {
    await setup();

    expect(hook.items).toHaveLength(16);
    expect(hook.canSubmit).toBe(false);

    await answerAll(hook, 'pass');

    expect(hook.answeredCount).toBe(16);
    expect(hook.canSubmit).toBe(true);
  });

  it('item gagal tanpa foto menahan submit sampai foto dilampirkan (DVIR-04)', async () => {
    await setup();
    await answerAll(hook, 'pass', { 'pre-05': 'fail' });

    expect(hook.canSubmit).toBe(false);
    expect(hook.failureCount).toBe(1);

    await act(async () => {
      hook.setPhoto('pre-05', 'file:///tmp/rem.jpg');
    });

    expect(hook.canSubmit).toBe(true);
  });

  it('mengirim payload lengkap dengan catatan defect dan foto server', async () => {
    mockSubmit.mockResolvedValue({ id: 'dvir-1' });
    mockUploadImage.mockResolvedValue('uploads/dvir/rem.jpg');
    await setup();
    await answerAll(hook, 'pass', { 'pre-02': 'fail' });
    await act(async () => {
      hook.setNote('pre-02', 'Rem blong');
      hook.setPhoto('pre-02', 'file:///tmp/rem.jpg');
      hook.setOdometer(310_200);
    });

    await act(async () => {
      await hook.submit('vehicle-1');
    });

    const payload = mockSubmit.mock.calls[0][0];
    expect(payload).toMatchObject({
      vehicleId: 'vehicle-1',
      inspectionType: 'PreTrip',
      odometerKm: 310_200,
      passed: false,
    });
    expect(payload.defectNotes).toContain('Rem blong');
    expect(payload.photoPaths).toEqual(['uploads/dvir/rem.jpg']);
    expect(JSON.parse(payload.checklistJson)).toHaveLength(16);
    expect(mockEnqueue).not.toHaveBeenCalled();
    expect(hook.inspection?.status).toBe('failed');
  });

  it('submit offline masuk antrean dan mempertahankan URI foto lokal (DVIR-02)', async () => {
    mockUploadImage.mockRejectedValue(new ApiError(0, 'Network request failed'));
    mockEnqueue.mockResolvedValue(undefined);
    await setup();
    await answerAll(hook, 'pass', { 'pre-02': 'fail' });
    await act(async () => {
      hook.setPhoto('pre-02', 'file:///tmp/rem.jpg');
    });

    await act(async () => {
      await hook.submit('vehicle-1');
    });

    expect(mockEnqueue).toHaveBeenCalledTimes(1);
    const queued = mockEnqueue.mock.calls[0][0];
    expect(queued).toMatchObject({ kind: 'dvir', path: '/api/driver/dvir', method: 'POST' });
    expect(queued.body.photoPaths).toEqual(['file:///tmp/rem.jpg']);
    expect(
      JSON.parse(queued.body.checklistJson).find((item: { id: string }) => item.id === 'pre-02').photoPath,
    ).toBe('file:///tmp/rem.jpg');
    expect(hook.inspection?.status).toBe('failed');
  });

  it('error validasi server tidak diantrekan dan diteruskan ke pemanggil', async () => {
    mockUploadImage.mockResolvedValue('uploads/dvir/rem.jpg');
    mockSubmit.mockRejectedValue(new ApiError(422, 'Checklist tidak valid'));
    await setup();
    await answerAll(hook, 'pass');

    let caught: unknown;
    await act(async () => {
      try {
        await hook.submit('vehicle-1');
      } catch (error) {
        caught = error;
      }
    });

    expect(caught).toBeInstanceOf(ApiError);
    expect(mockEnqueue).not.toHaveBeenCalled();
  });
});
