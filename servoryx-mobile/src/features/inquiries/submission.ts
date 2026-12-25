import { useCallback, useEffect, useRef, useState } from 'react';
import { ApiError } from '../../services/http';
import { onSessionEnd } from '../../services/queryClient';
import { requestKey } from '../../services/requestKey';

type Phase<T> =
  | { kind: 'idle' }
  | { kind: 'pending'; payload: T; startedAt: string }
  | { kind: 'failed'; error: unknown };
type Attempt<T> = { payload: T; key: string; uncertain: boolean };

function ambiguous(error: unknown) {
  return !(error instanceof ApiError && error.status && error.status < 500);
}

export function submissionMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.code === 'IDEMPOTENCY_CONFLICT')
      return 'This send key was already used with different content. Check your conversation before starting another send.';
    if (error.status === 404)
      return 'This service or conversation is no longer available. Your draft is still here.';
    if (error.status === 403)
      return 'This send was refused. Review your access or remove the unavailable attachment.';
    if (error.code === 'MEDIA_UNAVAILABLE')
      return 'Media storage is unavailable. Please retry in a moment.';
    if (error.status === 415 || error.status === 413)
      return 'The attachment format or size is unsupported. Choose another photo or record a new message.';
    if (error.status === 400)
      return 'Review your message and attachments, then try again.';
    if (error.status === 429)
      return 'Too many requests. Wait a moment and retry this send.';
  }
  return 'Send could not be confirmed. Retry the same submission to recover its result.';
}

export function useSubmission<T, R>(
  write: (payload: T, key: string, signal: AbortSignal) => Promise<R>,
  accept: (result: R) => void,
  mayHaveSent: (payload: T) => boolean = () => true,
) {
  const attempt = useRef<Attempt<T> | null>(null);
  const active = useRef<AbortController | null>(null);
  const [phase, setPhase] = useState<Phase<T>>({ kind: 'idle' });

  useEffect(() => {
    const dispose = () => {
      active.current?.abort();
      active.current = null;
      attempt.current = null;
    };
    const unregister = onSessionEnd(dispose);
    return () => {
      unregister();
      dispose();
    };
  }, []);

  async function run(operation: Attempt<T>) {
    if (active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setPhase({
      kind: 'pending',
      payload: operation.payload,
      startedAt: new Date().toISOString(),
    });
    let result: R;
    try {
      result = await write(operation.payload, operation.key, controller.signal);
    } catch (error) {
      if (!controller.signal.aborted) {
        operation.uncertain ||=
          mayHaveSent(operation.payload) && ambiguous(error);
        setPhase({ kind: 'failed', error });
      }
      return;
    } finally {
      if (active.current === controller) active.current = null;
    }
    if (!controller.signal.aborted) {
      attempt.current = null;
      setPhase({ kind: 'idle' });
      accept(result);
    }
  }

  return {
    phase,
    locked: phase.kind === 'pending' || !!attempt.current?.uncertain,
    submit(payload: T) {
      if (attempt.current || active.current) return;
      const operation = { payload, key: requestKey(), uncertain: false };
      attempt.current = operation;
      return run(operation);
    },
    retry() {
      if (attempt.current) return run(attempt.current);
    },
    // Editing an explicitly rejected payload starts a distinct logical request.
    edit: useCallback(() => {
      if (active.current || attempt.current?.uncertain) return;
      attempt.current = null;
      setPhase({ kind: 'idle' });
    }, []),
  };
}
