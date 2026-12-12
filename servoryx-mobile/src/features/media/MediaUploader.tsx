import React, { useEffect, useRef, useState } from 'react';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { ApiError } from '../../services/http';
import { onSessionEnd } from '../../services/queryClient';
import {
  discardMedia,
  uploadMedia,
  type MediaScope,
  type SelectedFile,
  type UploadedMedia,
} from './mediaApi';
import { MediaPreview } from './MediaPreview';
import { selectPdf, selectPhoto } from './pickers';
import { UploadCard, type TransferState } from './UploadCard';

type InputState = { file: SelectedFile; key: string };

function replayKey() {
  // This key deduplicates transfers. Server authorization never depends on its secrecy.
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, position => {
    const byte = Math.floor(Math.random() * 16);
    return (position === 'x' ? byte : (byte % 4) + 8).toString(16);
  });
}

function uploadMessage(error: unknown) {
  switch (error instanceof ApiError ? error.code : '') {
    case 'INVALID_MEDIA':
    case 'PAYLOAD_TOO_LARGE':
    case 'VALIDATION_ERROR':
      return {
        message: 'Choose a supported file within the size limit.',
        retry: false,
      };
    case 'FORBIDDEN':
    case 'ACCOUNT_BLOCKED':
      return {
        message: 'Your access changed. Check your permissions.',
        retry: false,
      };
    case 'CONFLICT':
      return {
        message: 'Choose the file again to start a new upload.',
        retry: false,
      };
    case 'MEDIA_UNAVAILABLE':
      return {
        message: 'File storage is temporarily unavailable. Try again shortly.',
        retry: true,
      };
    case 'RATE_LIMITED':
      return {
        message: 'Too many attempts. Wait a minute and retry.',
        retry: true,
      };
    default:
      return { message: 'Check your connection and retry.', retry: true };
  }
}

export function MediaUploader({
  title,
  scope,
  online,
  allowAnother = false,
  onChange,
}: {
  title: string;
  scope: MediaScope;
  online: boolean;
  allowAnother?: boolean;
  onChange?: (media: UploadedMedia | undefined) => void;
}) {
  const [state, setState] = useState<TransferState>({ kind: 'choose' });
  const [ready, setReady] = useState<UploadedMedia>();
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState(false);
  const active = useRef<AbortController | null>(null);
  const selected = useRef<InputState | null>(null);
  const acceptsPdf = scope.purpose === 'VERIFICATION_DOCUMENT';
  const isPrivate = acceptsPdf || scope.purpose === 'CHAT_IMAGE';
  const scopeKey = JSON.stringify(scope);

  useEffect(() => {
    const reset = () => {
      active.current?.abort();
      active.current = null;
      selected.current = null;
      setState({ kind: 'choose' });
      setReady(undefined);
      setPicking(false);
      setRemoving(false);
      setRemoveError(false);
    };
    reset();
    const unregister = onSessionEnd(reset);
    return () => {
      unregister();
      active.current?.abort();
      active.current = null;
      selected.current = null;
    };
  }, [scopeKey]);

  async function choose(picker: () => Promise<SelectedFile | undefined>) {
    if (active.current) return;
    const operation = new AbortController();
    active.current = operation;
    setPicking(true);
    try {
      const file = await picker();
      if (!file || operation.signal.aborted) return;
      const limit = file.type === 'application/pdf' ? 10 : 5;
      if (
        (file.size ?? 0) > limit * 1024 * 1024 ||
        ![
          'image/jpeg',
          'image/png',
          'image/webp',
          ...(acceptsPdf ? ['application/pdf'] : []),
        ].includes(file.type)
      ) {
        selected.current = null;
        setState({
          kind: 'failed',
          file: { ...file, uri: '' },
          message: 'Choose a supported file within the size limit.',
        });
        return;
      }
      selected.current = { file, key: replayKey() };
      setState({ kind: 'review', file });
    } catch {
      if (operation.signal.aborted) return;
      selected.current = null;
      setState({
        kind: 'failed',
        message: 'Choose a file available on this device.',
      });
    } finally {
      if (active.current === operation) {
        active.current = null;
        setPicking(false);
      }
    }
  }

  async function upload() {
    if (active.current || !selected.current || !online) return;
    const { file, key } = selected.current;
    const operation = new AbortController();
    active.current = operation;
    setState({ kind: 'sending', file });
    try {
      const media = await uploadMedia(
        scope,
        file,
        key,
        operation.signal,
        progress => {
          if (!operation.signal.aborted)
            setState({ kind: 'sending', file, progress });
        },
      );
      if (operation.signal.aborted) return;
      selected.current = null;
      setReady(media);
      setState({
        kind: 'ready',
        file: { ...file, uri: '', type: media.mimeType, size: media.bytes },
      });
      onChange?.(media);
    } catch (error) {
      if (operation.signal.aborted) return;
      const feedback = uploadMessage(error);
      setState({
        kind: 'failed',
        file,
        message: feedback.message,
        canRetry: feedback.retry,
      });
    } finally {
      if (active.current === operation) active.current = null;
    }
  }

  function cancel() {
    if (state.kind !== 'sending' || !selected.current) return;
    active.current?.abort();
    active.current = null;
    setState({ kind: 'cancelled', file: selected.current.file });
  }

  async function remove() {
    if (active.current || !ready || !online) return;
    const operation = new AbortController();
    active.current = operation;
    setRemoveError(false);
    setRemoving(true);
    try {
      await discardMedia(ready.ref, operation.signal);
      if (operation.signal.aborted) return;
      setReady(undefined);
      setState({ kind: 'choose' });
      onChange?.(undefined);
    } catch {
      if (!operation.signal.aborted) setRemoveError(true);
    } finally {
      if (active.current === operation) {
        active.current = null;
        setRemoving(false);
      }
    }
  }

  function startAnother() {
    if (active.current || !ready) return;
    setReady(undefined);
    setState({ kind: 'choose' });
    onChange?.(undefined);
  }

  return (
    <UploadCard
      title={title}
      state={state}
      online={online}
      isPrivate={isPrivate}
      acceptPdf={acceptsPdf}
      picking={picking}
      removing={removing}
      onPick={() => choose(selectPhoto)}
      onPdf={() => choose(selectPdf)}
      onUpload={upload}
      onCancel={cancel}
      onDiscard={remove}
    >
      {ready && !removeError ? (
        <MediaPreview
          key={ready.ref.assetId}
          media={ready.ref}
          online={online}
        />
      ) : null}
      {ready && allowAnother && !removeError ? (
        <Button
          label="Upload another file"
          variant="secondary"
          disabled={removing}
          onPress={startAnother}
        />
      ) : null}
      {removeError ? (
        <AppText color="danger" accessibilityRole="alert">
          Could not finish removing the upload. Try removing it again.
        </AppText>
      ) : null}
    </UploadCard>
  );
}
