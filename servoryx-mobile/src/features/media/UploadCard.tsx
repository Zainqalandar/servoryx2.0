import React from 'react';
import { ActivityIndicator, Image, StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { FileIcon, ImageIcon, LockKeyholeIcon } from '../../components/icons';
import { Card, StatusBadge } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { SelectedFile } from './mediaApi';

export type TransferState =
  | { kind: 'choose' }
  | { kind: 'review'; file: SelectedFile }
  | { kind: 'sending'; file: SelectedFile; progress?: number }
  | { kind: 'cancelled'; file: SelectedFile }
  | {
      kind: 'failed';
      file?: SelectedFile;
      message: string;
      canRetry?: boolean;
      reason?: 'connection' | 'selection';
    }
  | { kind: 'ready'; file: SelectedFile };

const noop = () => undefined;

export function UploadCard({
  title,
  isPrivate,
  acceptPdf,
  state,
  online = true,
  picking,
  removing,
  onPick = noop,
  onPdf = noop,
  onCancel = noop,
  onUpload = noop,
  onDiscard = noop,
  children,
}: React.PropsWithChildren<{
  title: string;
  isPrivate: boolean;
  acceptPdf: boolean;
  state: TransferState;
  online?: boolean;
  picking?: boolean;
  removing?: boolean;
  onPick?: () => void;
  onPdf?: () => void;
  onCancel?: () => void;
  onUpload?: () => void;
  onDiscard?: () => void;
}>) {
  const { colors, radius, sizes, space } = useAppTheme();
  const file = 'file' in state ? state.file : undefined;
  const pdf = file?.type === 'application/pdf';
  const FileKind = pdf ? FileIcon : ImageIcon;
  const retry =
    state.kind === 'cancelled' || (state.kind === 'failed' && state.canRetry);
  const progress = state.kind === 'sending' ? state.progress : undefined;
  return (
    <View style={{ gap: space[16] }}>
      <AppText variant="section" accessibilityRole="header">
        {title}
      </AppText>
      <Card>
        {file ? (
          <View
            style={[
              styles.row,
              {
                backgroundColor: colors.primarySoft,
                padding: space[12],
                gap: space[12],
                borderRadius: radius.control,
              },
            ]}
          >
            {!pdf && file.uri ? (
              <Image
                source={{ uri: file.uri }}
                style={{
                  width: sizes.touch,
                  height: sizes.touch,
                  borderRadius: space[8],
                }}
                accessible={false}
              />
            ) : (
              <FileKind
                size={sizes.icon}
                color={colors.primary}
                accessible={false}
              />
            )}
            <View style={styles.fill}>
              <AppText variant="subtitle">{file.name}</AppText>
              <AppText variant="meta" color="muted">
                {pdf ? 'PDF' : 'Image'}
                {file.size
                  ? ' · ' +
                    (file.size >= 1024 * 1024
                      ? (file.size / 1024 / 1024).toFixed(1) + ' MiB'
                      : Math.max(1, Math.round(file.size / 1024)) + ' KiB')
                  : ''}
              </AppText>
            </View>
          </View>
        ) : null}

        {state.kind === 'choose' ? (
          <>
            <View style={[styles.row, { gap: space[8] }]}>
              {isPrivate ? (
                <LockKeyholeIcon
                  color={colors.primary}
                  size={sizes.smallIcon}
                  accessible={false}
                />
              ) : null}
              <AppText color="muted" style={styles.fill}>
                {isPrivate
                  ? 'Only authorized people can view this file.'
                  : 'This image becomes public when its company page or listing is published.'}
              </AppText>
            </View>
            <AppText variant="meta" color="muted">
              JPEG, PNG or WebP up to 5 MiB
              {acceptPdf ? ' or PDF up to 10 MiB' : ''}.
            </AppText>
          </>
        ) : null}

        {state.kind === 'sending' ? (
          <View style={{ gap: space[8] }}>
            <AppText variant="label" accessibilityLiveRegion="polite">
              {progress === 99 ? 'Checking file…' : 'Uploading file…'}
            </AppText>
            {progress === undefined ? (
              <ActivityIndicator
                color={colors.primary}
                accessibilityLabel="Uploading file"
              />
            ) : (
              <View
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel="Upload progress"
                accessibilityValue={{ min: 0, max: 100, now: progress }}
                style={[
                  styles.track,
                  {
                    backgroundColor: colors.primarySoft,
                    height: space[8],
                    borderRadius: radius.pill,
                  },
                ]}
              >
                <View
                  style={[
                    styles.progress,
                    { backgroundColor: colors.primary, width: `${progress}%` },
                  ]}
                />
              </View>
            )}
            {progress !== undefined && progress < 99 ? (
              <AppText variant="meta" color="muted" accessible={false}>
                {progress}% uploaded
              </AppText>
            ) : null}
            <Button
              label="Cancel upload"
              variant="secondary"
              onPress={onCancel}
            />
          </View>
        ) : null}

        {state.kind === 'failed' || state.kind === 'cancelled' ? (
          <View
            style={{
              backgroundColor:
                state.kind === 'failed'
                  ? colors.dangerSoft
                  : colors.warningSoft,
              padding: space[12],
              borderRadius: radius.control,
              gap: space[4],
            }}
          >
            <AppText
              variant="subtitle"
              accessibilityRole="alert"
              style={{
                color:
                  state.kind === 'failed' ? colors.danger : colors.warningInk,
              }}
            >
              {state.kind === 'failed'
                ? state.file
                  ? 'Upload failed'
                  : 'Could not choose file'
                : 'Upload cancelled'}
            </AppText>
            <AppText variant="meta">
              {state.kind === 'failed'
                ? state.message
                : 'Retry this file or choose another.'}
            </AppText>
          </View>
        ) : null}

        {state.kind === 'review' || retry ? (
          <Button
            label={retry ? 'Retry upload' : 'Upload file'}
            onPress={onUpload}
            disabled={!online}
          />
        ) : null}
        {state.kind !== 'sending' && state.kind !== 'ready' ? (
          <>
            <Button
              label={file ? 'Choose another photo' : 'Choose photo'}
              variant={acceptPdf || file ? 'secondary' : 'primary'}
              icon={ImageIcon}
              disabled={picking}
              onPress={onPick}
            />
            {acceptPdf ? (
              <Button
                label={file ? 'Choose another PDF' : 'Choose PDF'}
                variant={file ? 'secondary' : 'primary'}
                icon={FileIcon}
                disabled={picking}
                onPress={onPdf}
              />
            ) : null}
          </>
        ) : null}

        {state.kind === 'ready' ? (
          <>
            <StatusBadge
              label={isPrivate ? 'Ready · Private' : 'Ready to attach'}
              tone="success"
            />
            <AppText
              variant="meta"
              color="muted"
              accessibilityLiveRegion="polite"
            >
              File uploaded. It is ready to attach.
            </AppText>
            {children}
            <Button
              label="Remove upload"
              variant="secondary"
              loading={removing}
              disabled={!online}
              onPress={onDiscard}
            />
          </>
        ) : null}
      </Card>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
  track: { overflow: 'hidden' },
  progress: { height: '100%' },
});
