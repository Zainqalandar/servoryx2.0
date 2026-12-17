import React, { useEffect, useRef, useState } from 'react';
import { Keyboard } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import { FileUpIcon, ImageIcon } from '../../components/icons';
import { ApiError } from '../../services/http';
import { onSessionEnd } from '../../services/queryClient';
import { requestKey } from '../../services/requestKey';
import {
  discardMedia,
  isSupportedPhoto,
  uploadMedia,
  type MediaScope,
  type SelectedFile,
  type UploadedMedia,
} from './mediaApi';
import { MediaPreview } from './MediaPreview';
import { MediaTransferScreen } from './MediaTransferScreen';
import { selectPdf, selectPhoto } from './pickers';
import { UploadCard, type TransferState } from './UploadCard';

type InputState = { file: SelectedFile; key: string };

function uploadMessage(error: unknown): {
  message: string;
  retry: boolean;
  reason?: 'connection';
} {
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
    case 'SESSION_INVALID':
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
    case 'NETWORK':
      return {
        message: 'When you’re back online, retry the same file.',
        retry: true,
        reason: 'connection',
      };
    default:
      return {
        message: 'Could not finish this upload. Try again.',
        retry: true,
      };
  }
}

export function MediaUploader({
  title,
  scope,
  online,
  serviceName,
  compactTrigger = false,
  thumbnail,
  allowAnother = false,
  onChange,
  onBusyChange,
}: {
  title: string;
  scope: MediaScope;
  online: boolean;
  serviceName?: string;
  compactTrigger?: boolean;
  thumbnail?: React.ReactNode;
  allowAnother?: boolean;
  onChange?: (
    media: UploadedMedia | undefined,
    action?: 'discarded' | 'another',
  ) => void;
  onBusyChange?: (busy: boolean) => void;
}) {
  const [state, setState] = useState<TransferState>({ kind: 'choose' });
  const [showTransfer, setShowTransfer] = useState(false);
  const [ready, setReady] = useState<UploadedMedia>();
  const [picking, setPicking] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [removeError, setRemoveError] = useState(false);
  const active = useRef<AbortController | null>(null);
  const selected = useRef<InputState | null>(null);
  const acceptsPdf = scope.purpose === 'VERIFICATION_DOCUMENT';
  const isPrivate =
    acceptsPdf || ['CHAT_IMAGE', 'ACCOUNT_PHOTO'].includes(scope.purpose);
  const scopeKey = JSON.stringify(scope);
  const busy = picking || removing || state.kind === 'sending';

  useEffect(() => {
    onBusyChange?.(busy);
  }, [onBusyChange, busy]);

  useEffect(() => {
    const reset = () => {
      active.current?.abort();
      active.current = null;
      selected.current = null;
      setState({ kind: 'choose' });
      setShowTransfer(false);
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
      const allowed =
        file.type === 'application/pdf'
          ? acceptsPdf && (file.size ?? 0) <= 10 * 1024 * 1024
          : isSupportedPhoto(file);
      if (!allowed) {
        selected.current = null;
        setState({
          kind: 'failed',
          file: { ...file, uri: '' },
          message: 'Choose a supported file within the size limit.',
          reason: 'selection',
        });
        return;
      }
      selected.current = { file, key: requestKey() };
      setState({ kind: 'review', file });
    } catch {
      if (operation.signal.aborted) return;
      selected.current = null;
      setState({
        kind: 'failed',
        message: 'Choose a file available on this device.',
        reason: 'selection',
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
        reason: feedback.reason,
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
      onChange?.(undefined, 'discarded');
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
    onChange?.(undefined, 'another');
  }

  function back() {
    if (picking || removing) return;
    if (state.kind === 'sending') {
      cancel();
      return;
    }
    setShowTransfer(false);
  }

  const catalogue = scope.purpose === 'SERVICE_IMAGE';
  const preview =
    ready && !removing && !removeError ? (
      <MediaPreview
        key={ready.ref.assetId}
        media={ready.ref}
        online={online}
        primary={acceptsPdf && ready.ref.resourceType === 'raw'}
      />
    ) : null;

  if (acceptsPdf || catalogue) {
    const destination = catalogue
      ? { kind: 'catalogue' as const, serviceName }
      : { kind: 'verification' as const };
    const label = ready
      ? catalogue
        ? 'View staged image'
        : 'View staged document'
      : state.kind !== 'choose'
      ? 'Continue upload'
      : catalogue
      ? 'Choose service image'
      : 'Add a document';
    function openTransfer() {
      Keyboard.dismiss();
      setShowTransfer(true);
    }
    return (
      <>
        {compactTrigger ? (
          <CompanyGroup>
            <CompanyRow
              title={state.kind === 'choose' ? title : label}
              accessibilityLabel={
                state.kind === 'choose' && !catalogue ? title : label
              }
              icon={catalogue ? ImageIcon : FileUpIcon}
              leading={thumbnail}
              action={
                catalogue && state.kind === 'choose'
                  ? 'Choose photo'
                  : undefined
              }
              onPress={openTransfer}
            />
          </CompanyGroup>
        ) : (
          <Button
            label={label}
            variant={ready ? 'secondary' : 'primary'}
            onPress={openTransfer}
          />
        )}
        {showTransfer ? (
          <MediaTransferScreen
            {...destination}
            state={state}
            preview={preview}
            online={online}
            picking={picking}
            removing={removing}
            removeError={removeError}
            onBack={back}
            onPick={() => choose(selectPhoto)}
            onPdf={() => choose(selectPdf)}
            onUpload={upload}
            onCancel={cancel}
            onRemove={remove}
            onAnother={ready && allowAnother ? startAnother : undefined}
          />
        ) : null}
      </>
    );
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
      {preview}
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
