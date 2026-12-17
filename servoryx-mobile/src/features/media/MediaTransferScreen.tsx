import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import { FeatureBackground } from '../../components/FeatureBackground';
import {
  ArrowLeftIcon,
  CircleAlertIcon,
  CircleStopIcon,
  CloudUploadIcon,
  FileTextIcon,
  FileUpIcon,
  GlobeIcon,
  ImageIcon,
  LockKeyholeIcon,
  RotateCcwIcon,
  ShieldCheckIcon,
  WifiOffIcon,
  type LucideIcon,
} from '../../components/icons';
import { BottomActionBar, Screen } from '../../components/Screen';
import { Card, StatusBadge } from '../../components/Surfaces';
import { ThemeProvider, useAppTheme } from '../../theme/ThemeProvider';
import type { Colors } from '../../theme/tokens';
import { useReducedMotion } from '../../theme/useReducedMotion';
import type { SelectedFile } from './mediaApi';
import type { TransferState } from './UploadCard';

type TransferScreenProps = {
  state: TransferState;
  online?: boolean;
  picking?: boolean;
  removing?: boolean;
  removeError?: boolean;
  preview?: React.ReactNode;
  onBack: () => void;
  onPick: () => void;
  onPdf?: () => void;
  onUpload: () => void;
  onCancel: () => void;
  onRemove: () => void;
  onAnother?: () => void;
} & ({ kind: 'verification' } | { kind: 'catalogue'; serviceName?: string });

export function MediaTransferScreen(props: TransferScreenProps) {
  const reduced = useReducedMotion();
  const screen = <TransferBody {...props} />;
  return (
    <Modal
      visible
      animationType={reduced ? 'none' : 'slide'}
      presentationStyle="fullScreen"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={props.onBack}
    >
      <SafeAreaProvider>
        {props.kind === 'catalogue' ? (
          <ThemeProvider initialMode="dark">{screen}</ThemeProvider>
        ) : (
          screen
        )}
      </SafeAreaProvider>
    </Modal>
  );
}

function TransferBody(props: TransferScreenProps) {
  const { colors, mode, sizes, space } = useAppTheme();
  const { fontScale, height } = useWindowDimensions();
  const scrollActions = fontScale > 1.5 || height < 560;
  const {
    state,
    online = true,
    picking,
    removing,
    removeError,
    preview,
    onBack,
    onPick,
    onPdf,
    onUpload,
    onCancel,
    onRemove,
    onAnother,
  } = props;
  const verification = props.kind === 'verification';
  const file = 'file' in state ? state.file : undefined;
  const pdf = file?.type === 'application/pdf';
  const fileSummary = file ? <FileSummary file={file} /> : null;
  const retry =
    state.kind === 'cancelled' || (state.kind === 'failed' && state.canRetry);
  const readyPdf = state.kind === 'ready' && pdf;
  const actions = (
    <>
      {state.kind === 'sending' ? (
        <Button label="Cancel upload" variant="secondary" onPress={onCancel} />
      ) : state.kind === 'ready' ? (
        <>
          {readyPdf ? (
            preview
          ) : (
            <Button label="Done" onPress={onBack} disabled={removing} />
          )}
          <Button
            label={verification ? 'Remove staged file' : 'Remove staged image'}
            variant="dangerGhost"
            disabled={!online}
            loading={removing}
            onPress={onRemove}
          />
        </>
      ) : (
        <>
          {state.kind === 'review' || retry ? (
            <Button
              label={
                retry
                  ? 'Retry upload'
                  : verification
                  ? 'Upload file'
                  : 'Upload image'
              }
              disabled={!online || picking}
              onPress={onUpload}
            />
          ) : null}
          {verification && state.kind !== 'choose' ? (
            <View style={[styles.replacements, { gap: space[8] }]}>
              <Button
                label="Choose new PDF"
                variant="ghost"
                disabled={picking}
                onPress={onPdf}
              />
              <Button
                label="Choose new photo"
                variant="ghost"
                disabled={picking}
                onPress={onPick}
              />
            </View>
          ) : (
            <>
              {verification ? (
                <Button label="Choose PDF" disabled={picking} onPress={onPdf} />
              ) : null}
              <Button
                label={
                  verification || !file
                    ? 'Choose photo'
                    : 'Choose another image'
                }
                variant={verification || file ? 'secondary' : 'primary'}
                disabled={picking}
                onPress={onPick}
              />
            </>
          )}
        </>
      )}
    </>
  );

  let title: string;
  let description: string;
  let body: React.ReactNode;
  switch (state.kind) {
    case 'choose':
      title = verification ? 'Add a document' : 'Catalogue image';
      description = verification
        ? 'Upload a PDF or photo as evidence for company verification.'
        : props.serviceName || 'Choose a photo for this service.';
      body = (
        <>
          {verification ? (
            <MediaPanel tone="feature">
              <FileIllustration icon={FileUpIcon} label="FILE" tone="feature" />
              <MediaNote
                icon={ShieldCheckIcon}
                description="Only authorized people can view it."
                onFeature
              />
            </MediaPanel>
          ) : null}
          <AcceptedFiles verification={verification} />
          {!verification ? <VisibilityNote /> : null}
        </>
      );
      break;
    case 'review':
      title = verification ? 'Review your file' : 'Catalogue image';
      description = verification
        ? 'Check that this is the document you want to upload.'
        : props.serviceName || 'Review the selected photo.';
      body = verification ? (
        <>
          <MediaPanel tone="selection">
            {pdf ? (
              <FileIllustration icon={FileTextIcon} label="PDF" />
            ) : (
              <SelectedPhoto key={state.file.uri} file={state.file} />
            )}
            {fileSummary}
          </MediaPanel>
          <MediaNote
            icon={LockKeyholeIcon}
            title="Private upload"
            description="This file won’t appear on your public company profile."
          />
        </>
      ) : (
        <>
          <SelectedPhoto key={state.file.uri} file={state.file} />
          {fileSummary}
          <VisibilityNote />
        </>
      );
      break;
    case 'sending':
      title = 'Uploading file';
      description = 'Keep this screen open until the transfer finishes.';
      body = (
        <>
          <MediaPanel tone="feature">
            <UploadMeter progress={state.progress} />
          </MediaPanel>
          {fileSummary}
          <MediaNote
            icon={RotateCcwIcon}
            description="If you cancel, you can retry the same file."
            plain
          />
        </>
      );
      break;
    case 'cancelled':
      title = 'Upload cancelled';
      description = 'The transfer stopped on this device.';
      body = (
        <MediaPanel tone="warning">
          <FileIllustration icon={CircleStopIcon} tone="warning" />
          <View style={styles.centeredBadge}>
            <StatusBadge label="Selection kept" tone="warning" verified />
          </View>
          {fileSummary}
        </MediaPanel>
      );
      break;
    case 'failed':
      title =
        state.reason === 'selection'
          ? 'Could not choose file'
          : 'Upload failed';
      description =
        state.reason !== 'selection'
          ? verification
            ? 'We couldn’t finish sending this document.'
            : 'We couldn’t finish sending this image.'
          : 'Select a supported file from your device.';
      body = (
        <>
          <MediaPanel tone="danger">
            <FileIllustration
              icon={
                state.reason === 'connection' ? WifiOffIcon : CircleAlertIcon
              }
              tone="danger"
            />
            <View style={[styles.center, { gap: space[4] }]}>
              {state.reason === 'connection' ? (
                <AppText variant="subtitle" color="danger">
                  Check your connection
                </AppText>
              ) : null}
              <AppText variant="meta" style={styles.centerText}>
                {state.message}
              </AppText>
            </View>
          </MediaPanel>
          {fileSummary}
        </>
      );
      break;
    case 'ready':
      title = verification ? 'Document uploaded' : 'Image uploaded';
      description = verification
        ? 'You can include this file when you submit your verification.'
        : 'Save the service to attach this image.';
      body = (
        <>
          {verification ? (
            <MediaPanel tone="feature">
              <View style={styles.badge}>
                <MediaNote
                  icon={LockKeyholeIcon}
                  description="Private"
                  onFeature
                />
              </View>
              <FileIllustration
                icon={pdf ? FileTextIcon : ImageIcon}
                label={pdf ? 'PDF' : 'PHOTO'}
                tone="feature"
              />
              {fileSummary}
            </MediaPanel>
          ) : (
            fileSummary
          )}
          {verification ? (
            <MediaNote
              icon={ShieldCheckIcon}
              title={pdf ? 'Device PDF viewer' : 'Private preview'}
              description="Only authorized people can open this document."
            />
          ) : (
            <VisibilityNote />
          )}
          {!readyPdf ? preview : null}
          {removeError ? (
            <AppText color="danger" accessibilityRole="alert">
              Could not finish removing the upload. Try removing it again.
            </AppText>
          ) : null}
          {onAnother && !removeError ? (
            <Button
              label="Upload another file"
              variant="secondary"
              disabled={removing}
              onPress={onAnother}
            />
          ) : null}
        </>
      );
  }

  return (
    <View
      style={[styles.fill, { backgroundColor: colors.canvas }]}
      accessibilityViewIsModal
    >
      <StatusBar
        barStyle={mode === 'dark' ? 'light-content' : 'dark-content'}
      />
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={[styles.headerBorder, { borderBottomColor: colors.border }]}
      >
        <View
          style={[
            styles.header,
            styles.row,
            {
              maxWidth: sizes.content,
              gap: space[8],
              paddingHorizontal: space[12],
            },
          ]}
        >
          <IconButton
            label="Back"
            icon={ArrowLeftIcon}
            onPress={onBack}
            disabled={picking || removing}
          />
          <AppText variant="label">
            {verification ? 'Verification' : 'Service catalogue'}
          </AppText>
        </View>
      </SafeAreaView>
      <Screen
        topInset={false}
        bottomInset={scrollActions}
        style={{ gap: space[16] }}
        footer={
          scrollActions ? undefined : (
            <BottomActionBar>{actions}</BottomActionBar>
          )
        }
      >
        <View style={{ gap: space[4] }}>
          <AppText
            variant="display"
            accessibilityRole={
              state.kind === 'failed' || state.kind === 'cancelled'
                ? 'alert'
                : 'header'
            }
            accessibilityLiveRegion="polite"
          >
            {title}
          </AppText>
          <AppText variant="meta" color="muted">
            {description}
          </AppText>
        </View>
        {body}
        {!online && state.kind !== 'sending' ? (
          <AppText
            variant="meta"
            color="muted"
            accessibilityLiveRegion="polite"
          >
            You’re offline. Reconnect to upload, open or remove files.
          </AppText>
        ) : null}
        {scrollActions ? (
          <View style={{ gap: space[12] }}>{actions}</View>
        ) : null}
      </Screen>
    </View>
  );
}

type PanelTone = 'feature' | 'selection' | 'warning' | 'danger';

function MediaPanel({
  tone,
  children,
}: React.PropsWithChildren<{ tone: PanelTone }>) {
  const { colors, radius, space } = useAppTheme();
  const background = {
    feature: colors.feature,
    selection: colors.primarySoft,
    warning: colors.warningSoft,
    danger: colors.dangerSoft,
  }[tone];
  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: background,
          borderRadius: radius.feature,
          padding: space[16],
          gap: space[12],
        },
      ]}
    >
      {tone === 'feature' ? <FeatureBackground /> : null}
      {children}
    </View>
  );
}

function FileIllustration({
  icon: Icon,
  label,
  tone = 'selection',
}: {
  icon: LucideIcon;
  label?: string;
  tone?: PanelTone;
}) {
  const { colors, radius, sizes, space } = useAppTheme();
  const compact = tone === 'warning' || tone === 'danger';
  const ink =
    tone === 'danger'
      ? colors.danger
      : tone === 'warning'
      ? colors.warningInk
      : colors.primary;
  const ringColor = tone === 'feature' ? colors.onFeature : ink;
  return (
    <View
      style={[
        styles.center,
        compact ? styles.compactIllustration : styles.illustration,
        { padding: space[12] },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {(compact ? [112, 132, 148] : [124, 152, 176]).map((diameter, index) => (
        <View
          key={diameter}
          pointerEvents="none"
          style={[
            styles.ring,
            {
              width: diameter,
              height: diameter,
              borderRadius: radius.pill,
              borderColor: ringColor,
              opacity: 0.24 - index * 0.05,
            },
          ]}
        />
      ))}
      <View
        style={[
          styles.center,
          {
            minWidth: compact ? sizes.avatar : sizes.avatar + space[40],
            minHeight: compact ? sizes.avatar : sizes.avatar + space[40],
            padding: space[12],
            gap: space[4],
            backgroundColor: colors.surface,
            borderRadius: compact ? radius.pill : radius.card,
          },
        ]}
      >
        <Icon
          size={compact ? sizes.icon : space[32]}
          color={ink}
          accessible={false}
        />
        {label ? (
          <AppText variant="label" style={{ color: ink }}>
            {label}
          </AppText>
        ) : null}
        {tone === 'feature' ? (
          <View
            style={[
              styles.center,
              styles.lockMark,
              {
                width: space[32],
                height: space[32],
                right: -space[8],
                bottom: -space[4],
                borderRadius: radius.pill,
                backgroundColor: colors.featureProgress,
                borderColor: colors.feature,
              },
            ]}
          >
            <LockKeyholeIcon
              size={space[16]}
              color={colors.feature}
              accessible={false}
            />
          </View>
        ) : null}
      </View>
    </View>
  );
}

const fileFormats: Record<string, string> = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
};

function FileSummary({ file }: { file: SelectedFile }) {
  const { sizes, space, radius, colors } = useAppTheme();
  const Icon = file.type === 'application/pdf' ? FileTextIcon : ImageIcon;
  const size =
    file.size == null
      ? undefined
      : file.size >= 1024 * 1024
      ? (file.size / (1024 * 1024)).toFixed(1) + ' MiB'
      : Math.ceil(file.size / 1024) + ' KiB';
  return (
    <Card style={[styles.row, { padding: space[12], gap: space[12] }]}>
      <View
        style={[
          styles.center,
          {
            width: space[40],
            height: space[40],
            borderRadius: radius.control,
            backgroundColor: colors.primarySoft,
          },
        ]}
      >
        <Icon
          size={sizes.smallIcon}
          color={colors.primary}
          accessible={false}
        />
      </View>
      <View style={styles.fill}>
        <AppText variant="label">{file.name}</AppText>
        <AppText variant="meta" color="muted">
          {[fileFormats[file.type] ?? 'File', size].filter(Boolean).join(' · ')}
        </AppText>
      </View>
    </Card>
  );
}

function SelectedPhoto({ file }: { file: SelectedFile }) {
  const { radius, colors } = useAppTheme();
  const [failed, setFailed] = useState(false);
  return failed ? (
    <MediaNote
      icon={ImageIcon}
      description="Preview unavailable for this photo."
    />
  ) : (
    <Image
      source={{ uri: file.uri }}
      accessibilityLabel="Selected photo preview"
      accessible
      resizeMode="cover"
      onError={() => setFailed(true)}
      style={[
        styles.photo,
        { borderRadius: radius.feature, backgroundColor: colors.primarySoft },
      ]}
    />
  );
}

function AcceptedFiles({ verification }: { verification: boolean }) {
  const { colors, sizes, space } = useAppTheme();
  const entries = [
    { icon: ImageIcon, type: 'JPEG, PNG or WebP', limit: 'Up to 5 MiB' },
  ];
  if (verification)
    entries.unshift({ icon: FileTextIcon, type: 'PDF', limit: 'Up to 10 MiB' });
  return (
    <Card style={{ padding: space[16], gap: space[8] }}>
      <AppText variant="label">Accepted files</AppText>
      {entries.map(({ icon: Icon, type, limit }) => (
        <View key={type} style={[styles.row, { gap: space[8] }]}>
          <Icon
            size={sizes.smallIcon}
            color={colors.primary}
            accessible={false}
          />
          <AppText variant="meta" style={styles.fill}>
            {type}
          </AppText>
          <AppText variant="meta" color="muted">
            {limit}
          </AppText>
        </View>
      ))}
    </Card>
  );
}

function VisibilityNote() {
  return (
    <MediaNote
      icon={GlobeIcon}
      title="Visibility"
      description="This photo becomes public when the listing is published."
    />
  );
}

function MediaNote({
  icon: Icon,
  title,
  description,
  onFeature,
  plain,
}: {
  icon: LucideIcon;
  title?: string;
  description: string;
  onFeature?: boolean;
  plain?: boolean;
}) {
  const { colors, sizes, space, radius } = useAppTheme();
  const textColor: keyof Colors = onFeature ? 'onFeature' : 'muted';
  return (
    <View
      style={[
        styles.row,
        title ? styles.noteTop : undefined,
        plain ? undefined : styles.noteBorder,
        {
          borderColor: onFeature ? colors.featureMuted + '40' : colors.border,
          borderRadius: radius.card,
          backgroundColor: plain
            ? colors.transparent
            : onFeature
            ? colors.onFeature + '10'
            : colors.surface,
          padding: plain ? space[0] : space[12],
          gap: space[12],
        },
      ]}
    >
      <View
        style={[
          styles.center,
          !onFeature &&
            !plain && {
              width: space[32],
              height: space[32],
              borderRadius: radius.pill,
              backgroundColor: colors.primarySoft,
            },
        ]}
      >
        <Icon
          size={sizes.smallIcon}
          color={onFeature ? colors.onFeature : colors.primary}
          accessible={false}
        />
      </View>
      <View style={styles.noteText}>
        {title ? (
          <AppText variant="label" color="primary">
            {title}
          </AppText>
        ) : null}
        <AppText variant="meta" color={textColor}>
          {description}
        </AppText>
      </View>
    </View>
  );
}

function UploadMeter({ progress }: { progress?: number }) {
  const { colors, space, radius, sizes } = useAppTheme();
  const checking = progress === 99;
  const determinate = progress !== undefined && !checking;
  return (
    <View style={{ gap: space[16], padding: space[8] }}>
      <View style={[styles.row, { gap: space[8] }]}>
        <View style={styles.fill}>
          {determinate ? (
            <AppText variant="metric" color="onFeature" accessible={false}>
              {progress}%
            </AppText>
          ) : null}
          <AppText color="featureMuted" accessibilityLiveRegion="polite">
            {checking
              ? 'Checking file…'
              : determinate
              ? 'of file transferred'
              : 'Transferring file…'}
          </AppText>
        </View>
        <View
          style={[
            styles.center,
            {
              width: sizes.touch,
              height: sizes.touch,
              borderRadius: radius.card,
              backgroundColor: colors.onFeature + '16',
            },
          ]}
        >
          <CloudUploadIcon
            size={sizes.icon}
            color={colors.onFeature}
            accessible={false}
          />
        </View>
      </View>
      {determinate ? (
        <>
          <View
            accessible
            accessibilityRole="progressbar"
            accessibilityLabel="Upload progress"
            accessibilityValue={{ min: 0, max: 100, now: progress }}
            style={[
              styles.panel,
              {
                height: space[12],
                borderRadius: radius.pill,
                backgroundColor: colors.onFeature + '55',
              },
            ]}
          >
            <View
              style={[
                styles.progressFill,
                {
                  width: `${progress}%`,
                  backgroundColor: colors.featureProgress,
                },
              ]}
            />
          </View>
          <View
            style={[styles.row, styles.endpoints]}
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
          >
            <AppText variant="label" color="featureMuted">
              0%
            </AppText>
            <AppText variant="label" color="featureMuted">
              100%
            </AppText>
          </View>
        </>
      ) : (
        <ActivityIndicator
          color={colors.onFeature}
          accessibilityLabel={checking ? 'Checking file' : 'Uploading file'}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  header: { width: '100%', alignSelf: 'center' },
  headerBorder: { borderBottomWidth: StyleSheet.hairlineWidth },
  center: { alignItems: 'center', justifyContent: 'center' },
  centerText: { textAlign: 'center' },
  illustration: { minHeight: 172 },
  compactIllustration: { minHeight: 144 },
  ring: { position: 'absolute', borderWidth: StyleSheet.hairlineWidth },
  panel: { overflow: 'hidden' },
  photo: { width: '100%', aspectRatio: 1.22 },
  noteText: { flexShrink: 1 },
  noteTop: { alignItems: 'flex-start' },
  noteBorder: { borderWidth: 1 },
  badge: { alignSelf: 'flex-start' },
  centeredBadge: { alignSelf: 'center' },
  lockMark: { position: 'absolute', borderWidth: 1 },
  endpoints: { justifyContent: 'space-between' },
  progressFill: { height: '100%' },
  replacements: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-around',
  },
});
