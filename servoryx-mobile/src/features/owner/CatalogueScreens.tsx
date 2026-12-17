import React, { useState } from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQueryClient } from '@tanstack/react-query';
import { Controller, useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import type { z } from 'zod';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { CompanyGroup, CompanyRow } from '../../components/CompanySurfaces';
import { ListIcon, WrenchIcon } from '../../components/icons';
import { BottomActionBar, Screen } from '../../components/Screen';
import {
  EmptyState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { Card, SectionHeader, StatusBadge } from '../../components/Surfaces';
import { PublicList, PublicPhoto } from '../discovery/parts';
import { MediaPreview } from '../media/MediaPreview';
import { MediaUploader } from '../media/MediaUploader';
import type { MediaRef } from '../media/mediaApi';
import { currency, type Business, type Service } from './contracts';
import { decimalAmount, serviceForm } from './forms';
import type { OwnerStack } from './navigation';
import { ownerApi } from './ownerApi';
import {
  OwnerForm,
  OwnerIdentity,
  OwnerPair,
  OwnerTitle,
} from './OwnerVisuals';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useBusiness, useOwnerPage, useService } from './queries';
import {
  applyFieldErrors,
  ConfirmDeactivate,
  FetchState,
  OwnerField,
  OwnerHeader,
  OwnerChoice,
  PageControls,
  priceLabel,
  SaveFeedback,
  Stack,
  useOwnerWrite,
  useOperations,
  VerifiedOperation,
} from './shared';

const currencies = currency.options.map(value => ({ value, label: value }));
type CatalogueNavigation = NativeStackScreenProps<
  OwnerStack,
  'Catalogue'
>['navigation'];

export function CatalogueScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'Catalogue'>) {
  return (
    <VerifiedOperation title="Service catalogue" back={navigation.goBack}>
      {company => (
        <Catalogue
          businessId={route.params.businessId}
          companyName={company.name}
          navigation={navigation}
        />
      )}
    </VerifiedOperation>
  );
}

function Catalogue({
  businessId,
  companyName,
  navigation,
}: {
  businessId: string;
  companyName: string;
  navigation: CatalogueNavigation;
}) {
  const business = useBusiness(businessId);
  const data = !business.error ? business.data : undefined;
  const services = useOwnerPage(
    ['business', businessId, 'services'],
    (cursor, signal) => ownerApi.services(businessId, cursor, signal),
    !!data,
  );
  return (
    <PublicList
      items={
        data && (!services.error || services.isFetchNextPageError)
          ? services.items
          : []
      }
      identify={item => item.id}
      dock={
        data?.active ? (
          <BottomActionBar bottomInset={false}>
            <Button
              label="Add service"
              onPress={() => navigation.push('ServiceEdit', { businessId })}
            />
          </BottomActionBar>
        ) : undefined
      }
      header={
        <Stack>
          <OwnerTitle
            title="Service catalogue"
            parent={data?.name ?? companyName}
            back={navigation.goBack}
          />
          <FetchState
            label="business profile"
            pending={business.isPending}
            error={business.error}
            retry={() => {
              business.refetch();
            }}
          />
          {data ? (
            <OwnerIdentity
              title={data.name}
              detail="Shared across branches"
              icon={ListIcon}
            />
          ) : null}
          {data ? <SectionHeader title="Catalogue services" /> : null}
        </Stack>
      }
      empty={
        data ? (
          <Stack>
            <FetchState
              label="catalogue services"
              pending={services.isPending}
              error={services.error}
              retry={() => {
                services.refetch();
              }}
            />
            {services.isSuccess ? (
              <EmptyState
                title="No services yet"
                message="Add a service with a catalogue image and base price."
              />
            ) : null}
          </Stack>
        ) : undefined
      }
      footer={data ? <PageControls query={services} /> : undefined}
      render={({ item }) => (
        <CompanyGroup>
          <CompanyRow
            title={item.name}
            detail={'Base price · ' + priceLabel(item.basePrice)}
            icon={WrenchIcon}
            leading={
              item.active && data?.active ? (
                <ServiceThumbnail image={item.image} name={item.name} />
              ) : undefined
            }
            accessibilityLabel={
              (item.active && data?.active
                ? 'Edit service '
                : 'View service ') + item.name
            }
            onPress={() =>
              navigation.push('ServiceEdit', { businessId, serviceId: item.id })
            }
          >
            <StatusBadge
              label={item.active ? 'Active' : 'Inactive'}
              tone={item.active ? 'success' : 'neutral'}
            />
          </CompanyRow>
        </CompanyGroup>
      )}
    />
  );
}

function ServiceThumbnail({ image, name }: { image: MediaRef; name: string }) {
  const { sizes } = useAppTheme();
  return (
    <PublicPhoto
      media={image}
      title={name + ' image'}
      thumbnail
      thumbnailSize={sizes.avatar}
      placeholder={WrenchIcon}
    />
  );
}

export function ServiceEditScreen({
  navigation,
  route,
}: NativeStackScreenProps<OwnerStack, 'ServiceEdit'>) {
  return (
    <VerifiedOperation title="Service profile" back={navigation.goBack}>
      {company => (
        <ServiceContent
          {...route.params}
          companyName={company.name}
          back={navigation.goBack}
        />
      )}
    </VerifiedOperation>
  );
}

function ServiceContent({
  businessId,
  serviceId,
  companyName,
  back,
}: {
  businessId: string;
  serviceId?: string;
  companyName: string;
  back: () => void;
}) {
  const business = useBusiness(businessId);
  const service = useService(businessId, serviceId);
  const error = business.error ?? service.error;
  const pending = business.isPending || (!!serviceId && service.isPending);
  if (
    !pending &&
    !error &&
    business.data &&
    (!serviceId || service.data) &&
    business.data.active &&
    service.data?.active !== false
  )
    return (
      <ServiceForm
        key={serviceId ?? businessId}
        business={business.data}
        companyName={companyName}
        editing={service.data}
        back={back}
      />
    );
  return (
    <Screen bottomInset={false}>
      <OwnerHeader
        title={service.data?.name ?? 'Service profile'}
        scope={[companyName, ...(business.data ? [business.data.name] : [])]}
        back={back}
      />
      <FetchState
        label="catalogue service"
        pending={pending}
        error={error}
        retry={() => {
          business.refetch();
          if (serviceId) service.refetch();
        }}
      />
      {!pending && !error && service.data ? (
        <Card>
          <StatusBadge
            label={service.data.active ? 'Active service' : 'Inactive service'}
          />
          <AppText>{service.data.description}</AppText>
          <AppText color="primary">
            {priceLabel(service.data.basePrice)}
          </AppText>
        </Card>
      ) : null}
      {!pending && !error ? (
        <UnavailableState
          title="Service editing unavailable"
          message="An active business and service are required."
        />
      ) : null}
    </Screen>
  );
}

export function ServiceForm({
  editing,
  business,
  companyName,
  back,
}: {
  editing?: Service;
  business: Pick<Business, 'id' | 'type' | 'name'>;
  companyName: string;
  back: () => void;
}) {
  const { space } = useAppTheme();
  const [picture, setPicture] = useState<MediaRef>();
  const [showSavedImage, setShowSavedImage] = useState(false);
  const [imageError, setImageError] = useState(false);
  const [transferBusy, setTransferBusy] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const write = useOwnerWrite<Service>();
  const deactivate = useOwnerWrite<void>();
  const client = useQueryClient();
  const { key, api } = useOperations();
  const categories = useOwnerPage(
    ['business', business.id, 'categories'],
    (cursor, signal) => api.categories(business.id, cursor, signal),
    true,
    key,
  );
  const form = useForm<z.infer<typeof serviceForm>>({
    resolver: zodResolver(serviceForm),
    defaultValues: {
      name: editing?.name ?? '',
      description: editing?.description ?? '',
      categoryId: editing?.categoryId ?? '',
      currencyCode: editing?.basePrice.currencyCode ?? 'PKR',
      amount: editing?.basePrice.amount ?? '',
    },
  });
  const serviceName = useWatch({ control: form.control, name: 'name' });
  const save = form.handleSubmit(
    ({ amount, currencyCode, categoryId, ...fields }) => {
      if (transferBusy) return;
      if (!editing && !picture) {
        setImageError(true);
        return;
      }
      return write.run(
        () =>
          api.saveService(
            business.id,
            {
              ...fields,
              categoryId: categoryId || null,
              imageAssetId: picture?.assetId,
              basePrice: { amount: decimalAmount(amount), currencyCode },
            },
            editing?.id,
          ),
        saved => {
          client.setQueryData(
            [...key, 'business', business.id, 'service', saved.id],
            saved,
          );
          back();
        },
        error =>
          applyFieldErrors(error, form.setError, {
            name: 'name',
            description: 'description',
            categoryId: 'categoryId',
            basePrice: 'amount',
            'basePrice.currencyCode': 'currencyCode',
            'basePrice.amount': 'amount',
          }),
      );
    },
  );
  const options = [
    { value: '', label: 'No category' },
    ...categories.items
      .filter(value => value.businessType === business.type)
      .map(value => ({ value: value.id, label: value.name })),
  ];
  if (
    editing?.categoryId &&
    !options.some(option => option.value === editing.categoryId)
  )
    options.push({
      value: editing.categoryId,
      label: 'Keep existing category',
    });
  return (
    <OwnerForm
      actions={
        <Button
          label="Save service"
          disabled={!write.online || deactivate.busy || transferBusy}
          loading={write.busy}
          onPress={() => {
            save();
          }}
        />
      }
    >
      <OwnerTitle
        title={editing ? 'Edit service' : 'Add service'}
        parent={business.name}
        detail={editing?.name ?? companyName}
        back={back}
      />
      {!write.online ? <OfflineBanner /> : null}
      <Stack>
        <SectionHeader title="Service details" />
        <OwnerField
          name="name"
          label="Service name"
          control={form.control}
          editable={!write.busy}
          maxLength={160}
        />
        <OwnerField
          name="description"
          label="Description"
          area
          style={{ minHeight: space[40] + space[20] }}
          control={form.control}
          editable={!write.busy}
          maxLength={4000}
        />
        <Controller
          control={form.control}
          name="categoryId"
          render={({ field, fieldState }) => (
            <Stack>
              <OwnerChoice
                label="Category"
                disclosure
                value={field.value}
                options={options}
                onChange={field.onChange}
                disabled={write.busy}
              />
              {fieldState.error ? (
                <AppText accessibilityRole="alert" color="danger">
                  {fieldState.error.message}
                </AppText>
              ) : null}
            </Stack>
          )}
        />
      </Stack>
      <FetchState
        label="service categories"
        pending={categories.isPending}
        error={categories.isFetchNextPageError ? undefined : categories.error}
        retry={() => {
          categories.refetch();
        }}
      />
      <PageControls query={categories} />
      <Stack>
        <SectionHeader title="Catalogue image" />
        {editing && !picture ? (
          showSavedImage ? (
            <MediaPreview media={editing.image} online={write.online} />
          ) : (
            <Button
              label="View saved service image"
              variant="ghost"
              compact
              onPress={() => setShowSavedImage(true)}
            />
          )
        ) : null}
        <MediaUploader
          scope={{ purpose: 'SERVICE_IMAGE', businessId: business.id }}
          title="Service image"
          compactTrigger
          thumbnail={
            editing && !picture ? (
              <ServiceThumbnail image={editing.image} name={editing.name} />
            ) : undefined
          }
          serviceName={serviceName.trim()}
          online={write.online && !write.busy}
          onBusyChange={setTransferBusy}
          onChange={value => {
            setPicture(value?.ref);
            setImageError(false);
          }}
        />
        {imageError ? (
          <AppText color="danger" accessibilityRole="alert">
            Upload a service image before saving.
          </AppText>
        ) : null}
      </Stack>
      <OwnerPair>
        <Controller
          control={form.control}
          name="currencyCode"
          render={({ field, fieldState }) => (
            <Stack>
              <OwnerChoice
                label="Base currency"
                disclosure
                value={field.value}
                options={currencies}
                onChange={field.onChange}
                disabled={write.busy}
              />
              {fieldState.error ? (
                <AppText accessibilityRole="alert" color="danger">
                  {fieldState.error.message}
                </AppText>
              ) : null}
            </Stack>
          )}
        />
        <OwnerField
          name="amount"
          label="Base price"
          control={form.control}
          keyboardType="decimal-pad"
          editable={!write.busy}
        />
      </OwnerPair>
      <SaveFeedback error={write.error} />
      {editing ? (
        <>
          <Button
            label="Deactivate service"
            variant="destructive"
            disabled={write.busy || !write.online}
            onPress={() => setConfirm(true)}
          />
          <ConfirmDeactivate
            label={editing.name}
            kind="service"
            open={confirm}
            close={() => setConfirm(false)}
            online={deactivate.online}
            pending={deactivate.busy}
            error={deactivate.error}
            confirm={() => {
              deactivate.run(
                () => api.deactivateService(business.id, editing.id),
                back,
              );
            }}
          />
        </>
      ) : null}
    </OwnerForm>
  );
}
