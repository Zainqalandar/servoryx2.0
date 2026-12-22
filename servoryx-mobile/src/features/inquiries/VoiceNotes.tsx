import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  AppState,
  NativeModules,
  PermissionsAndroid,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { AppText } from '../../components/AppText';
import { PlayIcon, SquareIcon } from '../../components/icons';
import { onSessionEnd } from '../../services/queryClient';
import { useAppTheme } from '../../theme/ThemeProvider';
import {
  fetchMediaTicket,
  type MediaRef,
  type MediaTicket,
} from '../media/mediaApi';
import type { Message } from './inquiryApi';

type VoiceModule = {
  requestPermission(): Promise<boolean>;
  start(): Promise<void>;
  meter(): Promise<{ ms: number; level: number }>;
  cancel(): void;
  finish(): Promise<string>;
  discard(uri: string): void;
  play(url: string): Promise<void>;
  position(): Promise<number>;
  stop(): void;
};
const native = () => NativeModules.ServoryxVoice as VoiceModule | undefined;
export const discardRecording = (uri: string) => native()?.discard(uri);

// The app has one microphone and one player. A stale ticket must never
// interrupt a newer playback or start sound after leaving the conversation.
let stopPlayback: (() => void) | undefined;
let recorder: AbortController | undefined;

export function voiceTime(ms: number) {
  const seconds = Math.floor(ms / 1000);
  return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}

type Recording = { ms: number; levels: number[] };
export function useRecording(covered: boolean) {
  const [note, setNote] = useState<Recording>();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState('');
  const operation = useRef<AbortController | undefined>(undefined);

  const cancel = useCallback(() => {
    const current = operation.current;
    if (!current) return;
    current.abort();
    if (recorder === current) {
      recorder = undefined;
      native()?.cancel();
    }
    operation.current = undefined;
    setNote(undefined);
    setStarting(false);
  }, []);
  useFocusEffect(
    useCallback(() => {
      const unregister = onSessionEnd(cancel);
      const listener = AppState.addEventListener('change', state => {
        if (state === 'background' && operation.current) {
          cancel();
          setError('Recording cancelled while the app was in the background.');
        }
      });
      return () => {
        unregister();
        listener.remove();
        cancel();
      };
    }, [cancel]),
  );

  useEffect(() => {
    if (covered && operation.current) {
      cancel();
      setError('Recording cancelled while the conversation was hidden.');
    }
  }, [covered, cancel]);

  async function start() {
    if (covered || operation.current || recorder) return;
    const current = new AbortController();
    operation.current = current;
    setStarting(true);
    setError('');
    const audio = native();
    try {
      if (!audio) throw new Error('Audio unavailable');
      const granted =
        Platform.OS === 'android'
          ? (await PermissionsAndroid.request(
              PermissionsAndroid.PERMISSIONS.RECORD_AUDIO,
            )) === PermissionsAndroid.RESULTS.GRANTED
          : await audio.requestPermission();
      if (current.signal.aborted) return;
      if (!granted) {
        cancel();
        setError(
          'Allow microphone access in Settings to record a voice message.',
        );
        return;
      }
      if (recorder) throw new Error('Microphone busy');
      stopPlayback?.();
      recorder = current;
      await audio.start();
      if (current.signal.aborted) return;
      setStarting(false);
      setNote({ ms: 0, levels: Array(32).fill(0) });
    } catch {
      if (current.signal.aborted) return;
      cancel();
      setError('Microphone unavailable. Check access and try again.');
    }
  }
  const metering = !!note && note.ms < 120000;
  useEffect(() => {
    if (!metering) return;
    const current = operation.current;
    let active = true;
    const timer = setInterval(async () => {
      try {
        const sample = await native()?.meter();
        if (!active || current !== operation.current || !sample) return;
        setNote(
          old =>
            old && {
              ms: sample.ms,
              levels: [...old.levels.slice(1), Math.sqrt(sample.level) * 100],
            },
        );
      } catch {
        if (!active || current !== operation.current) return;
        cancel();
        setError('Recording interrupted. Tap the microphone to try again.');
      }
    }, 120);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [metering, cancel]);

  async function finish() {
    const current = operation.current;
    if (!current || recorder !== current || !note) return;
    setNote(undefined);
    try {
      const file = await native()?.finish();
      if (current.signal.aborted) {
        if (file) discardRecording(file);
        return;
      }
      return file;
    } catch {
      if (!current.signal.aborted)
        setError('Record for at least half a second and try again.');
    } finally {
      if (recorder === current) recorder = undefined;
      if (operation.current === current) operation.current = undefined;
    }
  }
  return { note, starting, start, cancel, finish, error, setError };
}

export function Waveform({
  levels,
  color,
  progress = 1,
}: {
  levels: number[];
  color: string;
  progress?: number;
}) {
  const { space, radius } = useAppTheme();
  return (
    <View style={[styles.wave, { height: space[32] }]} accessible={false}>
      {levels.map((level, i) => (
        <View
          key={i}
          style={[
            styles.bar,
            i / levels.length >= progress && styles.unplayed,
            {
              height: Math.max(3, (space[32] * level) / 100),
              borderRadius: radius.pill,
              backgroundColor: color,
            },
          ]}
        />
      ))}
    </View>
  );
}

export function VoicePlayer({
  media,
  voice,
  mine = false,
  loadTicket = fetchMediaTicket,
}: {
  media: MediaRef;
  voice?: Message['voice'];
  mine?: boolean;
  loadTicket?: (ref: MediaRef, signal: AbortSignal) => Promise<MediaTicket>;
}) {
  const { colors, space, sizes, radius } = useAppTheme();
  const [elapsed, setElapsed] = useState<number>();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const active = useRef<AbortController | undefined>(undefined);
  const stop = useCallback(() => {
    if (!active.current) return;
    active.current.abort();
    active.current = undefined;
    stopPlayback = undefined;
    native()?.stop();
    setElapsed(undefined);
    setLoading(false);
  }, []);
  useFocusEffect(
    useCallback(() => {
      const unregister = onSessionEnd(stop);
      const sub = AppState.addEventListener('change', state => {
        if (state !== 'active') stop();
      });
      return () => {
        unregister();
        sub.remove();
        stop();
      };
    }, [stop]),
  );
  async function toggle() {
    if (active.current) return stop();
    const audio = native();
    if (recorder || !audio) {
      setFailed(true);
      return;
    }
    stopPlayback?.();
    const request = new AbortController();
    active.current = request;
    stopPlayback = stop;
    setLoading(true);
    setFailed(false);
    try {
      const ticket = await loadTicket(media, request.signal);
      if (request.signal.aborted) return;
      if (
        ticket.mimeType !== 'audio/wav' ||
        Date.parse(ticket.expiresAt) <= Date.now()
      )
        throw new Error('Audio unavailable');
      await audio.play(ticket.url);
      if (request.signal.aborted) return;
      setLoading(false);
      setElapsed(0);
      const timer = setInterval(async () => {
        try {
          const position = await audio.position();
          if (request.signal.aborted) return;
          if (position < 0) stop();
          else setElapsed(position);
        } catch {
          if (!request.signal.aborted) {
            stop();
            setFailed(true);
          }
        }
      }, 200);
      request.signal.addEventListener('abort', () => clearInterval(timer));
    } catch {
      if (!request.signal.aborted) {
        stop();
        setFailed(true);
      }
    }
  }
  const playing = elapsed !== undefined;
  const Icon = playing ? SquareIcon : PlayIcon;
  const color = mine ? colors.onPrimary : colors.primary;
  const ink = mine ? colors.primary : colors.onPrimary;
  const duration = voice?.durationMs ?? 0;
  return (
    <View>
      <View style={[styles.row, { gap: space[8] }]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={
            playing || loading ? 'Stop voice message' : 'Play voice message'
          }
          accessibilityState={{ busy: loading }}
          onPress={toggle}
          style={[styles.control, { height: sizes.touch, width: sizes.touch }]}
        >
          <View
            style={[
              styles.control,
              {
                height: space[40],
                width: space[40],
                backgroundColor: color,
                borderRadius: radius.pill,
              },
            ]}
          >
            {loading ? (
              <ActivityIndicator color={ink} />
            ) : (
              <Icon color={ink} fill={ink} size={sizes.smallIcon} />
            )}
          </View>
        </Pressable>
        {voice ? (
          <Waveform
            levels={voice.waveform}
            color={color}
            progress={playing ? elapsed / duration : 1}
          />
        ) : (
          <AppText>Voice message</AppText>
        )}
        {voice || playing ? (
          <AppText
            color={mine ? 'onPrimary' : 'ink'}
            variant="meta"
            style={[
              styles.duration,
              { paddingLeft: space[8], borderLeftColor: color },
            ]}
          >
            {voiceTime(playing ? elapsed : Math.round(duration / 1000) * 1000)}
          </AppText>
        ) : null}
      </View>
      {failed ? (
        <AppText
          accessibilityRole="alert"
          variant="meta"
          color={mine ? 'onPrimary' : 'danger'}
        >
          Audio unavailable. Tap play to retry.
        </AppText>
      ) : null}
    </View>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  bar: { width: '1.6%' },
  unplayed: { opacity: 0.5 },
  wave: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  control: { alignItems: 'center', justifyContent: 'center' },
  duration: {
    fontVariant: ['tabular-nums'],
    borderLeftWidth: StyleSheet.hairlineWidth,
  },
});
