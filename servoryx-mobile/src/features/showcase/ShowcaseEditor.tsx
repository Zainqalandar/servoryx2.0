import React, { useEffect, useRef, useState } from 'react';
import { Alert, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { KeyboardForm } from '../../components/Screen';
import { SelectField } from '../../components/SelectField';
import { Card, StatusBadge } from '../../components/Surfaces';
import {
  ErrorState,
  LoadingState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { TextField } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { requestKey } from '../../services/requestKey';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ChatHeader } from '../inquiries/parts';
import { denied, useInquiryAccount } from '../inquiries/queries';
import { MediaPreview } from '../media/MediaPreview';
import { MediaUploader } from '../media/MediaUploader';
import type { MediaRef, MediaScope } from '../media/mediaApi';
import { currency } from '../owner/contracts';
import { ShowcaseScopeHeading } from './ShowcaseScreens';
import {
  postInput,
  productInput,
  showcaseApi,
  showcaseKey,
  type ManagedItem,
  type ShowcaseDraft,
} from './api';

type Props = NativeStackScreenProps<AppStack, 'EditShowcase'>;
const currencyOptions = currency.options.map(code => ({
  value: code,
  label: code,
}));
type Currency = (typeof currency.options)[number];

export function ShowcaseEditor({ route, navigation }: Props) {
  const target = route.params;
  const online = useSession(state => state.online);
  const account = useInquiryAccount();
  const focused = useIsFocused();
  const client = useQueryClient();
  const [lost, setLost] = useState(false);
  const query = useQuery({
    queryKey: [...showcaseKey(target, account), 'editor', target.id],
    queryFn: async ({ signal }) =>
      target.id
        ? showcaseApi.managedDetail({ ...target, id: target.id }, signal)
        : {
            scopeName: (await showcaseApi.managedList(target, null, signal))
              .scopeName,
            item: null,
          },
    enabled: !!account && online && focused && !lost,
    refetchInterval: online && focused && !lost ? 12000 : false,
  });
  const accessLost = lost || denied(query.error);
  useEffect(() => {
    if (accessLost) {
      setLost(true);
      client.removeQueries({ queryKey: showcaseKey(target, account) });
    }
  }, [accessLost, client, account, target]);
  if (accessLost || !query.data)
    return (
      <KeyboardForm>
        <ChatHeader title="Content editor" onBack={navigation.goBack} />
        {!online ? <OfflineBanner /> : null}
        {accessLost ? (
          <UnavailableState
            title="Workspace unavailable"
            message="Return to your workspace to choose a scope you can manage."
          />
        ) : query.isError ? (
          <ErrorState
            title="Could not open the editor"
            message="Try again to check the selected scope."
            onRetry={() => {
              query.refetch();
            }}
          />
        ) : online ? (
          <LoadingState label="Checking workspace access…" />
        ) : null}
      </KeyboardForm>
    );
  return (
    <EditorForm
      target={target}
      account={account}
      name={query.data.scopeName}
      item={query.data.item}
      back={navigation.goBack}
      onDenied={() => setLost(true)}
      key={target.id ?? target.targetId}
    />
  );
}

function EditorForm({
  target,
  account,
  name,
  item,
  back,
  onDenied,
}: {
  target: ShowcaseDraft;
  account: string;
  name: string;
  item: ManagedItem | null;
  back: () => void;
  onDenied: () => void;
}) {
  const online = useSession(state => state.online);
  const { space } = useAppTheme();
  const client = useQueryClient();
  const product = target.kind === 'products';
  const [productName, setProductName] = useState(
    item && 'name' in item ? item.name : '',
  );
  const [written, setWritten] = useState(
    item ? ('description' in item ? item.description : item.caption) : '',
  );
  const [amount, setAmount] = useState(
    item && 'price' in item ? item.price?.amount ?? '' : '',
  );
  const [code, setCode] = useState<Currency>(
    item && 'price' in item ? item.price?.currencyCode ?? 'PKR' : 'PKR',
  );
  const [photos, setPhotos] = useState<MediaRef[]>(
    item ? ('image' in item ? [item.image] : item.media) : [],
  );
  const [transfer, setTransfer] = useState(false);
  const [slot, setSlot] = useState(0);
  const [busy, setBusy] = useState(false);
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<string>();
  const [key] = useState(requestKey);
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);

  const scope: MediaScope =
    target.kind === 'products'
      ? { purpose: 'PRODUCT_IMAGE', businessId: target.targetId }
      : {
          purpose: 'PORTFOLIO_MEDIA',
          portfolioScope: target.scope,
          portfolioTargetId: target.targetId,
        };
  const needed = photos.length === 0;
  const parsed = product
    ? productInput.safeParse({
        name: productName,
        description: written,
        imageAssetId: photos[0]?.assetId,
        price: amount.trim()
          ? { amount: amount.trim(), currencyCode: code }
          : null,
      })
    : postInput.safeParse({
        caption: written,
        mediaAssetIds: photos.map(photo => photo.assetId),
      });

  async function action(work: (signal: AbortSignal) => Promise<unknown>) {
    if (active.current || !online || transfer) return;
    const operation = new AbortController();
    active.current = operation;
    setBusy(true);
    setFailure(undefined);
    try {
      await work(operation.signal);
      if (operation.signal.aborted) return;
      client.invalidateQueries({ queryKey: showcaseKey(target, account) });
      client.invalidateQueries({ queryKey: showcaseKey(target, null) });
      client.invalidateQueries({ queryKey: ['discovery', 'public-image'] });
      back();
    } catch (error) {
      if (operation.signal.aborted) return;
      if (denied(error)) onDenied();
      else if (
        error instanceof ApiError &&
        error.details.some(detail => detail.code === 'invalid_media')
      )
        setFailure(
          'A photo is no longer available for this scope. Remove it and upload a replacement.',
        );
      else
        setFailure(
          error instanceof ApiError && error.code === 'CONFLICT'
            ? 'This draft may already be saved. Return to the list to check it.'
            : 'Your draft is still here. Check your connection and try again.',
        );
    } finally {
      active.current = null;
      if (!operation.signal.aborted) setBusy(false);
    }
  }

  function save() {
    setTried(true);
    if (!parsed.success) return;
    action(signal => showcaseApi.save(target, parsed.data, key, signal));
  }
  function changeVisibility(remove = false) {
    if (!item || !target.id) return;
    const record = { ...target, id: target.id };
    const title = remove
      ? 'Remove this item?'
      : item.active
      ? 'Unpublish this item?'
      : 'Publish this item?';
    Alert.alert(
      title,
      remove ? 'This item will leave the gallery.' : undefined,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: remove ? 'Remove' : item.active ? 'Unpublish' : 'Publish',
          style: remove ? 'destructive' : 'default',
          onPress: () => {
            action(signal =>
              remove
                ? showcaseApi.remove(record, signal)
                : showcaseApi.publish(record, !item.active, signal),
            );
          },
        },
      ],
    );
  }

  return (
    <KeyboardForm avoidAndroidKeyboard>
      <ChatHeader
        title={
          item
            ? product
              ? 'Edit product'
              : 'Edit portfolio post'
            : product
            ? 'Add product'
            : 'Add portfolio post'
        }
        onBack={back}
      />
      {!online ? <OfflineBanner /> : null}
      <ShowcaseScopeHeading target={target} name={name} />
      <Card>
        {item?.status === 'HIDDEN' ? (
          <StatusBadge label="Hidden by moderation" tone="warning" />
        ) : null}
        {product ? (
          <TextField
            label="Product name"
            value={productName}
            onChangeText={setProductName}
            maxLength={160}
            editable={!busy}
            error={
              tried && !productName.trim()
                ? 'Enter the product name.'
                : undefined
            }
          />
        ) : null}
        <TextField
          label={product ? 'Description' : 'Caption'}
          value={written}
          onChangeText={setWritten}
          multiline
          maxLength={4000}
          editable={!busy}
          error={
            tried && !written.trim()
              ? product
                ? 'Enter a description.'
                : 'Enter a caption.'
              : undefined
          }
        />
        {product ? (
          <>
            <TextField
              label="Optional price"
              value={amount}
              onChangeText={setAmount}
              keyboardType="decimal-pad"
              editable={!busy}
              maxLength={15}
              placeholder="0.00"
              error={
                tried &&
                !!amount.trim() &&
                !/^(0|[1-9]\d{0,11})\.\d{2}$/.test(amount.trim())
                  ? 'Enter an amount with two decimal places.'
                  : undefined
              }
            />
            <SelectField
              label="Currency"
              value={code}
              options={currencyOptions}
              onChange={setCode}
              disabled={busy}
            />
          </>
        ) : null}
      </Card>
      <View style={{ gap: space[12] }}>
        <AppText variant="subtitle">
          {product ? 'Product image' : `Photos · ${photos.length} of 10`}
        </AppText>
        {photos.map((photo, index) => (
          <Card key={photo.assetId}>
            <MediaPreview media={photo} online={online} />
            <Button
              label={product ? 'Remove image' : `Remove photo ${index + 1}`}
              variant="secondary"
              disabled={busy || transfer}
              onPress={() =>
                setPhotos(current =>
                  current.filter(value => value.assetId !== photo.assetId),
                )
              }
            />
          </Card>
        ))}
        {photos.length < (product ? 1 : 10) ? (
          <MediaUploader
            key={slot}
            title={product ? 'Upload product image' : 'Upload portfolio photo'}
            scope={scope}
            online={online && !busy}
            onBusyChange={setTransfer}
            onChange={upload => {
              if (!upload) return;
              setPhotos(current => [...current, upload.ref]);
              setTransfer(false);
              setSlot(value => value + 1);
            }}
          />
        ) : null}
        {tried && needed ? (
          <AppText color="danger" accessibilityRole="alert">
            {product
              ? 'Upload a product image before saving.'
              : 'Upload at least one photo before saving.'}
          </AppText>
        ) : null}
      </View>
      {failure ? (
        <AppText color="danger" accessibilityRole="alert">
          {failure}
        </AppText>
      ) : null}
      <Button
        label={product ? 'Save product' : 'Save post'}
        loading={busy}
        disabled={!online || transfer}
        onPress={save}
      />
      {item ? (
        <>
          {item.status === 'ACTIVE' ? (
            <Button
              label={item.active ? 'Unpublish' : 'Publish'}
              variant="secondary"
              disabled={!online || busy || transfer}
              onPress={() => changeVisibility()}
            />
          ) : null}
          <Button
            label={product ? 'Remove product' : 'Remove post'}
            variant="secondary"
            disabled={!online || busy || transfer}
            onPress={() => changeVisibility(true)}
          />
        </>
      ) : null}
    </KeyboardForm>
  );
}
