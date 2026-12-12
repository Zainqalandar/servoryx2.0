import React, { useState } from 'react';
import { View } from 'react-native';
import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { Card, StatusBadge } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { MediaUploader } from './MediaUploader';
import { MediaPreview } from './MediaPreview';
import { discardMedia, listStagedMedia, type MediaRef } from './mediaApi';

const verification = { purpose: 'VERIFICATION_DOCUMENT' } as const;

function EarlierUpload({
  file,
  online,
  onRemoved,
}: {
  file: { ref: MediaRef; mimeType: string; createdAt: string };
  online: boolean;
  onRemoved: () => void;
}) {
  const discard = useMutation({
    mutationFn: () => discardMedia(file.ref),
    onSuccess: onRemoved,
  });
  return (
    <Card>
      <StatusBadge label="Staged · Private" tone="success" />
      <AppText variant="subtitle">
        {file.mimeType === 'application/pdf'
          ? 'Verification PDF'
          : 'Verification photo'}
      </AppText>
      <AppText variant="meta" color="muted">
        {new Date(file.createdAt).toLocaleDateString()}
      </AppText>
      {!discard.isError && !discard.isPending ? (
        <MediaPreview media={file.ref} online={online} />
      ) : null}
      {discard.isError ? (
        <AppText accessibilityRole="alert" color="danger">
          Could not finish removing this file.
        </AppText>
      ) : null}
      <Button
        label={discard.isError ? 'Retry removal' : 'Remove staged file'}
        variant="secondary"
        loading={discard.isPending}
        disabled={!online}
        onPress={() => discard.mutate()}
      />
    </Card>
  );
}

export function VerificationUploads({
  accountId,
  online,
}: {
  accountId: string;
  online: boolean;
}) {
  const [show, setShow] = useState(false);
  const [justUploaded, setJustUploaded] = useState<string>();
  const client = useQueryClient();
  const { space } = useAppTheme();
  const key = ['media', accountId, verification.purpose] as const;
  const query = useInfiniteQuery({
    queryKey: key,
    enabled: show && online,
    initialPageParam: null as string | null,
    queryFn: ({ pageParam, signal }) =>
      listStagedMedia(verification, pageParam, signal),
    getNextPageParam: last => last.page.nextCursor ?? undefined,
  });
  const files =
    query.data?.pages
      .flatMap(page => page.items)
      .filter(item => item.ref.assetId !== justUploaded) ?? [];

  return (
    <View style={{ gap: space[12] }}>
      <MediaUploader
        title="Verification document"
        allowAnother
        scope={verification}
        online={online}
        onChange={media => {
          setJustUploaded(media?.ref.assetId);
          client.invalidateQueries({ queryKey: key });
        }}
      />
      <Button
        label={show ? 'Hide earlier uploads' : 'View earlier uploads'}
        variant="secondary"
        accessibilityState={{ expanded: show }}
        onPress={() => setShow(current => !current)}
      />
      {show ? (
        <>
          {query.isError ? (
            <Button
              label="Retry earlier uploads"
              variant="secondary"
              disabled={!online}
              onPress={() => query.refetch()}
            />
          ) : null}
          {query.isPending && online ? (
            <AppText accessibilityLiveRegion="polite">Loading uploads…</AppText>
          ) : null}
          {!online && !files.length ? (
            <AppText color="muted">Connect to view earlier uploads.</AppText>
          ) : null}
          {query.isSuccess && !files.length ? (
            <AppText color="muted">No earlier uploads.</AppText>
          ) : null}
          {files.map(file => (
            <EarlierUpload
              key={file.ref.assetId}
              file={file}
              online={online}
              onRemoved={() => client.invalidateQueries({ queryKey: key })}
            />
          ))}
          {query.hasNextPage ? (
            <Button
              label="Load more uploads"
              variant="secondary"
              loading={query.isFetchingNextPage}
              disabled={!online}
              onPress={() => query.fetchNextPage()}
            />
          ) : null}
        </>
      ) : null}
    </View>
  );
}
