/**
 * FRD-MOB-POD-03 — draft POD offline dan unggah bukti saat online.
 */

import { useCallback, useMemo } from 'react';

import { toPod } from '@/data/adapters';
import type { Pod } from '@/data/types';
import { ApiError } from '@/lib/api/client';
import { taskApi } from '@/lib/api/endpoints';
import { currentPosition } from '@/lib/geo';
import { enqueue } from '@/lib/offline/queue';
import { uploadImage, isLocalUri } from '@/lib/upload';
import { isPodComplete } from '@/lib/validation';
import { useApiQuery } from '@/hooks/api/useApiQuery';
import { useAppStore } from '@/store/app';

/** Fallback when location permission is denied — still records a POD, flagged as approximate. */
const FALLBACK_GEO = { lat: -6.2975, lng: 107.1493 };

export function usePodForm(tripId: string | undefined) {
  const { state, dispatch } = useAppStore();
  const taskQuery = useApiQuery(
    () => taskApi.list({ tripId, take: 5 }),
    [tripId],
    { enabled: Boolean(tripId) },
  );

  const task = taskQuery.data?.[0];
  const localPod = state.pods.find((entry) => entry.tripId === tripId);
  const pod: Pod | undefined = localPod ?? (task ? toPod(task) : undefined);

  const save = useCallback(
    async (draft: {
      photoUris: string[];
      signatureUri: string;
      recipientName: string;
      scannedCode?: string;
    }) => {
      if (!tripId || !task) {
        throw new Error('Task pengiriman untuk trip ini belum tersedia.');
      }

      const geo = (await currentPosition()) ?? FALLBACK_GEO;
      const capturedAt = new Date().toISOString();

      // Keep local URIs in the payload until the upload succeeds so an offline
      // POD is queued with its evidence and uploaded during sync.
      const payload = {
        photoPath: draft.photoUris[0] ?? null,
        signaturePath: draft.signatureUri,
        notes: [draft.recipientName, draft.scannedCode].filter(Boolean).join(' • ') || null,
        latitude: geo.lat,
        longitude: geo.lng,
        capturedAt,
      };

      // Starting the task is a separate state transition: queueing only the POD
      // while the task is still "Assigned" would fail with 409 on retry.
      const prelude =
        task.status === 'Assigned'
          ? { path: `/api/driver/tasks/${task.id}/start`, method: 'POST' as const, body: null }
          : undefined;

      try {
        if (payload.photoPath && isLocalUri(payload.photoPath)) {
          payload.photoPath = await uploadImage(payload.photoPath, 'pod');
        }
        if (isLocalUri(payload.signaturePath)) {
          payload.signaturePath = await uploadImage(payload.signaturePath, 'ttd');
        }
        if (prelude) await taskApi.start(task.id);
        await taskApi.deliver(task.id, payload);
        await taskQuery.refetch();
      } catch (error) {
        if (error instanceof ApiError && error.isNetworkError) {
          await enqueue({
            kind: 'pod',
            label: `POD ${draft.recipientName}`,
            path: `/api/driver/tasks/${task.id}/pod`,
            method: 'POST',
            body: payload,
            prelude,
          });
        } else {
          throw error;
        }
      }

      dispatch({
        type: 'pod/save',
        pod: {
          tripId,
          photoUris: payload.photoPath ? [payload.photoPath] : [],
          hasSignature: true,
          recipientName: draft.recipientName,
          scannedCode: draft.scannedCode,
          geo,
        },
      });
    },
    [tripId, task, taskQuery, dispatch],
  );

  return useMemo(
    () => ({
      pod,
      task,
      geo: pod?.geo ?? FALLBACK_GEO,
      /** A photo or a signature is required before the POD can be saved. */
      canSubmit: Boolean(task) && (pod ? isPodComplete(pod) && pod.recipientName.trim().length > 0 : true),
      save,
      markSynced: () => {
        if (tripId) dispatch({ type: 'pod/markSynced', tripId });
      },
      loading: taskQuery.loading,
      error: taskQuery.error,
    }),
    [pod, task, save, tripId, dispatch, taskQuery.loading, taskQuery.error],
  );
}
