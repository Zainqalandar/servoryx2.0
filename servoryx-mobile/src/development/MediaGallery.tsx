import React, { useState } from 'react';
import { Alert, Image, View } from 'react-native';
import { Button } from '../components/Button';
import { MediaTransferScreen } from '../features/media/MediaTransferScreen';
import type { TransferState } from '../features/media/UploadCard';
import { useAppTheme } from '../theme/ThemeProvider';

const document = {
  uri: '',
  name: 'company-registration.pdf',
  type: 'application/pdf',
  size: 2202009,
};
const cataloguePhoto = {
  uri:
    Image.resolveAssetSource(require('./assets/catalogue-sample.webp'))?.uri ??
    '',
  name: 'kitchen-mixer.jpg',
  type: 'image/jpeg',
  size: 798720,
};
const previews = [
  { label: 'Choose media', state: { kind: 'choose' } },
  { label: 'Review selection', state: { kind: 'review', file: document } },
  {
    label: 'Upload progress',
    state: { kind: 'sending', file: document, progress: 45 },
  },
  { label: 'Cancelled upload', state: { kind: 'cancelled', file: document } },
  {
    label: 'Upload failed',
    state: {
      kind: 'failed',
      file: document,
      message: 'When you’re back online, retry the same file.',
      canRetry: true,
      reason: 'connection',
    },
  },
  { label: 'Private preview ready', state: { kind: 'ready', file: document } },
  {
    label: 'Catalogue image',
    catalogue: true,
    state: { kind: 'review', file: cataloguePhoto },
  },
] satisfies { label: string; state: TransferState; catalogue?: boolean }[];

type GallerySelection = { state: TransferState; catalogue?: boolean };

export function MediaGallery() {
  const [preview, setPreview] = useState<GallerySelection>();
  const [showStates, setShowStates] = useState(false);
  const { space } = useAppTheme();
  const close = () => setPreview(undefined);
  const file = preview?.catalogue ? cataloguePhoto : document;
  function change(state: TransferState) {
    setPreview(current => current && { ...current, state });
  }
  return (
    <View style={{ gap: space[12] }}>
      <Button
        label="Media state previews"
        variant="secondary"
        accessibilityState={{ expanded: showStates }}
        onPress={() => setShowStates(current => !current)}
      />
      {showStates
        ? previews.map(example => (
            <Button
              key={example.label}
              label={example.label}
              variant="ghost"
              onPress={() => setPreview(example)}
            />
          ))
        : null}
      {preview ? (
        <MediaTransferScreen
          {...(preview.catalogue
            ? {
                kind: 'catalogue' as const,
                serviceName: 'Kitchen mixer replacement',
              }
            : { kind: 'verification' as const })}
          state={preview.state}
          preview={
            <Button
              label="Open PDF"
              onPress={() =>
                Alert.alert(
                  'Gallery preview',
                  'This example doesn’t contain a real PDF.',
                )
              }
            />
          }
          onBack={() =>
            preview.state.kind === 'sending'
              ? change({ kind: 'cancelled', file })
              : close()
          }
          onPick={() => change({ kind: 'review', file })}
          onPdf={() => change({ kind: 'review', file: document })}
          onUpload={() => change({ kind: 'sending', file, progress: 45 })}
          onCancel={() => change({ kind: 'cancelled', file })}
          onRemove={() => change({ kind: 'choose' })}
        />
      ) : null}
    </View>
  );
}
