import React, { useState } from 'react';
import { View } from 'react-native';
import { Button } from '../components/Button';
import { UploadCard, type TransferState } from '../features/media/UploadCard';
import { useAppTheme } from '../theme/ThemeProvider';

const file = {
  uri: '',
  name: 'company-registration.pdf',
  type: 'application/pdf',
  size: 2202009,
};
const previews: Record<TransferState['kind'], TransferState> = {
  choose: { kind: 'choose' },
  review: { kind: 'review', file },
  sending: { kind: 'sending', file, progress: 45 },
  cancelled: { kind: 'cancelled', file },
  failed: {
    kind: 'failed',
    file,
    message: 'Check your connection and retry.',
    canRetry: true,
  },
  ready: { kind: 'ready', file },
};
const options = [
  { value: 'choose', label: 'Choose file' },
  { value: 'review', label: 'Review selection' },
  { value: 'sending', label: 'In progress' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'failed', label: 'Failed' },
  { value: 'ready', label: 'Ready' },
] as const;

export function MediaGallery() {
  const [state, setState] = useState<TransferState['kind']>('sending');
  const [showStates, setShowStates] = useState(false);
  const { space } = useAppTheme();
  const selected = options.find(option => option.value === state)!;
  return (
    <View style={{ gap: space[12] }}>
      <Button
        label={`Media state preview · ${selected.label}`}
        variant="secondary"
        accessibilityState={{ expanded: showStates }}
        onPress={() => setShowStates(current => !current)}
      />
      {showStates
        ? options.map(option => (
            <Button
              key={option.value}
              label={option.label}
              variant="ghost"
              accessibilityState={{ selected: state === option.value }}
              onPress={() => {
                setState(option.value);
                setShowStates(false);
              }}
            />
          ))
        : null}
      <UploadCard
        title="Verification document"
        isPrivate
        acceptPdf
        state={previews[state]}
        onPick={() => setState('review')}
        onPdf={() => setState('review')}
        onUpload={() => setState('sending')}
        onCancel={() => setState('cancelled')}
        onDiscard={() => setState('choose')}
      />
    </View>
  );
}
