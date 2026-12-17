import React, { useEffect, useRef, useState } from 'react';
import { Image, Linking, StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { onSessionEnd } from '../../services/queryClient';
import { useAppTheme } from '../../theme/ThemeProvider';
import { fetchMediaTicket, type MediaRef, type MediaTicket } from './mediaApi';

export function MediaPreview({
  media,
  online,
  anonymous = false,
  loadTicket,
  primary = false,
  openLabel,
}: {
  media: MediaRef;
  online: boolean;
  anonymous?: boolean;
  loadTicket?: (ref: MediaRef, signal: AbortSignal) => Promise<MediaTicket>;
  primary?: boolean;
  openLabel?: string;
}) {
  const { radius, space } = useAppTheme();
  const active = useRef<AbortController | null>(null);
  const [ticket, setTicket] = useState<MediaTicket>();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const mustSignIn = media.visibility === 'RESTRICTED' && anonymous;

  useEffect(() => {
    const cancel = () => {
      active.current?.abort();
      active.current = null;
      setTicket(undefined);
      setBusy(false);
      setFailed(false);
    };
    const unregister = onSessionEnd(cancel);
    return () => {
      unregister();
      active.current?.abort();
      active.current = null;
    };
  }, []);
  useEffect(() => {
    if (!ticket) return;
    const timer = setTimeout(
      () => setTicket(undefined),
      Math.max(0, Date.parse(ticket.expiresAt) - Date.now()),
    );
    return () => clearTimeout(timer);
  }, [ticket]);

  async function open() {
    if (active.current || !online || mustSignIn) return;
    const operation = new AbortController();
    active.current = operation;
    setFailed(false);
    setBusy(true);
    try {
      const result = await (loadTicket
        ? loadTicket(media, operation.signal)
        : fetchMediaTicket(media, operation.signal, anonymous));
      if (operation.signal.aborted) return;
      if (Date.parse(result.expiresAt) <= Date.now())
        throw new Error('LINK_EXPIRED');
      if (result.mimeType === 'application/pdf')
        await Linking.openURL(result.url);
      else setTicket(result);
    } catch {
      if (!operation.signal.aborted) setFailed(true);
    } finally {
      if (active.current === operation) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <View style={{ gap: space[8] }}>
      {ticket ? (
        <>
          <Image
            source={{ uri: ticket.url, cache: 'reload' }}
            resizeMode="contain"
            accessibilityLabel="Uploaded image preview"
            style={[styles.preview, { borderRadius: radius.control }]}
            onError={() => {
              setTicket(undefined);
              setFailed(true);
            }}
          />
          <Button
            label="Close preview"
            variant="secondary"
            onPress={() => setTicket(undefined)}
          />
        </>
      ) : (
        <Button
          label={
            failed
              ? 'Retry preview'
              : openLabel ??
                (media.resourceType === 'raw' ? 'Open PDF' : 'Preview image')
          }
          variant={primary ? 'primary' : 'secondary'}
          disabled={!online || mustSignIn}
          loading={busy}
          onPress={open}
        />
      )}
      {failed ? (
        <AppText color="danger" accessibilityRole="alert">
          Could not open this file. Check your connection or access and try
          again.
        </AppText>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  preview: { width: '100%', aspectRatio: 4 / 3 },
});
