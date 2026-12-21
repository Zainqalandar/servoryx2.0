import React, { useEffect, useState } from 'react';
import {
  Keyboard,
  Pressable,
  SectionList,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  InfoIcon,
  MapIcon,
  MapPinIcon,
  WrenchIcon,
  XIcon,
} from '../../components/icons';
import {
  EmptyState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { SearchField } from '../../components/TextField';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { BranchDetailsSheet } from './BranchDetailsSheet';
import {
  BranchReviewSummary,
  CompanyIdentity,
  servicePrice,
} from './BranchServiceParts';
import type { PublicBranch, PublicService } from './discoveryApi';
import type { ExploreStack } from './navigation';
import { PageFooter, PublicPhoto, RequestState, typeLabels } from './parts';
import { useBranchServices } from './useBranchServices';

function BranchSummary({
  branch,
  details,
  map,
}: {
  branch: PublicBranch;
  details: () => void;
  map: () => void;
}) {
  const { colors, space, sizes, radius } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const stack = width / fontScale < 335;
  return (
    <View
      style={{
        marginHorizontal: space[8],
        padding: space[16],
        borderRadius: radius.card,
        backgroundColor: colors.primarySoft,
        gap: space[8],
      }}
    >
      <View style={[styles.row, { gap: space[8] }]}>
        <MapPinIcon
          color={colors.primary}
          size={sizes.icon}
          accessible={false}
        />
        <AppText variant="subtitle" style={styles.bold}>
          {branch.name}
        </AppText>
      </View>
      <View style={[styles.between, { gap: space[4] }]}>
        <AppText variant="meta" color="muted">
          {typeLabels[branch.business.type]} · {branch.city}
        </AppText>
        <BranchReviewSummary rating={branch.rating} />
      </View>
      <View
        style={[
          !stack && styles.actions,
          { gap: space[8], marginTop: space[4] },
        ]}
      >
        <Button
          label="View branch details"
          icon={InfoIcon}
          compact
          style={!stack && styles.details}
          onPress={details}
        />
        <Button
          label="Map"
          icon={MapIcon}
          compact
          variant="secondary"
          accessibilityLabel={'Show ' + branch.name + ' on map'}
          style={[!stack && styles.fill, { borderColor: colors.primary }]}
          onPress={map}
        />
      </View>
    </View>
  );
}

function CatalogueCard({
  service,
  open,
}: {
  service: PublicService;
  open: () => void;
}) {
  const { colors, radius, motion, space, sizes } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const stack = width / fontScale < 305;
  const price = servicePrice(service.effectivePrice);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'View service ' + service.name}
      accessibilityHint={service.description + ' ' + price}
      onPress={open}
      style={({ pressed }) => [
        styles.card,
        !stack && styles.row,
        {
          marginHorizontal: space[12],
          marginBottom: space[8],
          padding: space[8],
          gap: space[12],
          borderRadius: radius.card,
          borderColor: colors.border,
          backgroundColor: colors.surface,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <PublicPhoto
        media={service.image}
        title={service.name + ' photo'}
        placeholder={WrenchIcon}
        thumbnail={!stack}
        thumbnailSize={Math.min(sizes.avatar + space[40], width * 0.24)}
        aspectRatio={2.2}
      />
      <View style={[styles.row, !stack && styles.fill, { gap: space[4] }]}>
        <View style={[styles.fill, { gap: space[4] }]}>
          <AppText
            style={styles.cardTitle}
            numberOfLines={stack ? undefined : 2}
          >
            {service.name}
          </AppText>
          {service.description ? (
            <AppText variant="meta" color="muted" numberOfLines={2}>
              {service.description}
            </AppText>
          ) : null}
          <AppText variant="subtitle" color="primary" style={styles.bold}>
            {price}
          </AppText>
        </View>
        <ChevronRightIcon
          color={colors.muted}
          size={sizes.smallIcon}
          accessible={false}
        />
      </View>
    </Pressable>
  );
}

export function BranchCatalogueScreen({
  route,
  navigation,
}: NativeStackScreenProps<ExploreStack, 'InquiryServices'>) {
  const { companyId, businessId, branchId } = route.params;
  const { colors, space, sizes, motion } = useAppTheme();
  const { height, fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const online = useSession(state => state.online);
  const [details, setDetails] = useState(false);
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const typed = text.trim().toLowerCase();
  const typing = search !== typed;
  useEffect(() => {
    if (!typing) return;
    const timer = setTimeout(() => setSearch(typed), 250);
    return () => clearTimeout(timer);
  }, [typed, typing]);
  function clear() {
    setText('');
    setSearch('');
  }
  const { branch, profile, page, services, error, retry } = useBranchServices(
    route.params,
    search,
    !typing,
  );
  function map() {
    Keyboard.dismiss();
    setDetails(false);
    navigation.push('CompanyProfile', {
      companyId,
      selectedBranchId: branchId,
      openMapAtBranch: true,
    });
  }
  const pending = typing || profile.isPending || (!!branch && page.isPending);
  const body = { paddingHorizontal: space[12], gap: space[12] };
  return (
    <View
      style={[
        styles.fill,
        {
          backgroundColor: colors.surface,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={[styles.content, styles.fill, { maxWidth: sizes.content }]}>
        <View
          style={[
            styles.row,
            { paddingVertical: space[8], paddingRight: space[12] },
          ]}
        >
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={navigation.goBack}
            style={({ pressed }) => [
              styles.back,
              {
                width: sizes.touch,
                height: sizes.touch,
                opacity: pressed ? motion.pressedOpacity : 1,
              },
            ]}
          >
            <ChevronLeftIcon
              size={sizes.icon}
              color={colors.ink}
              accessible={false}
            />
          </Pressable>
          {branch ? (
            <CompanyIdentity branch={branch} />
          ) : (
            <AppText variant="subtitle">Branch services</AppText>
          )}
        </View>
        <SectionList<PublicService>
          sections={[{ key: 'branch-services', data: services }]}
          stickySectionHeadersEnabled={height / fontScale >= 500}
          removeClippedSubviews={false}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          contentContainerStyle={{ paddingBottom: space[24] }}
          keyExtractor={item => item.branchServiceId}
          ListHeaderComponent={
            <View style={{ gap: space[8] }}>
              {!online ? <OfflineBanner /> : null}
              {branch ? (
                <BranchSummary
                  branch={branch}
                  map={map}
                  details={() => {
                    Keyboard.dismiss();
                    setDetails(true);
                  }}
                />
              ) : null}
            </View>
          }
          renderSectionHeader={() =>
            branch ? (
              <View
                style={[
                  body,
                  {
                    backgroundColor: colors.surface,
                    paddingVertical: space[12],
                  },
                ]}
              >
                <SearchField
                  label="Search services"
                  hideLabel
                  placeholder="Search services"
                  value={text}
                  onChangeText={value => (value ? setText(value) : clear())}
                  onSubmitEditing={() => setSearch(typed)}
                  autoCorrect={false}
                  maxLength={120}
                  trailing={
                    text ? (
                      <IconButton
                        label="Clear service search"
                        icon={XIcon}
                        onPress={clear}
                      />
                    ) : undefined
                  }
                />
                <View style={[styles.between, { gap: space[4] }]}>
                  <AppText
                    variant="section"
                    accessibilityRole="header"
                    style={styles.bold}
                  >
                    Available services
                  </AppText>
                  {!typing && page.isSuccess ? (
                    <AppText
                      variant="meta"
                      color="muted"
                      accessibilityLiveRegion="polite"
                    >
                      {services.length}
                      {services.length === 1 ? ' service' : ' services'}
                      {page.hasNextPage ? ' shown' : ''}
                    </AppText>
                  ) : null}
                </View>
              </View>
            ) : null
          }
          renderItem={({ item }) => (
            <CatalogueCard
              service={item}
              open={() => {
                Keyboard.dismiss();
                navigation.push('BranchServiceViewer', {
                  companyId,
                  businessId,
                  branchId,
                  branchServiceId: item.branchServiceId,
                  search,
                });
              }}
            />
          )}
          ListFooterComponent={
            <View style={body}>
              <RequestState
                label={typing ? 'search results' : 'available services'}
                pending={online && pending}
                error={error}
                retry={retry}
              />
              {profile.isSuccess && !branch ? (
                <UnavailableState
                  title="Branch unavailable"
                  message="Choose a current branch from the company’s public profile."
                />
              ) : null}
              {branch && !typing && page.isSuccess && !services.length ? (
                search ? (
                  <>
                    <EmptyState
                      title="No matching services"
                      message="Try a different service name."
                    />
                    <Button
                      label="Clear search"
                      variant="secondary"
                      onPress={clear}
                    />
                  </>
                ) : (
                  <EmptyState
                    title="No available services"
                    message="Choose another branch to see its services."
                  />
                )
              ) : null}
              {branch && !typing ? (
                <PageFooter
                  more={page.hasNextPage}
                  pending={page.isFetchingNextPage}
                  failed={page.isFetchNextPageError}
                  load={() => page.fetchNextPage()}
                />
              ) : null}
            </View>
          }
        />
      </View>
      {branch ? (
        <BranchDetailsSheet
          branch={branch}
          visible={details}
          onClose={() => setDetails(false)}
          map={map}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  content: { alignSelf: 'center', width: '100%' },
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  actions: { flexDirection: 'row' },
  details: { flex: 2.2 },
  between: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  bold: { fontWeight: '700' },
  back: { alignItems: 'center', justifyContent: 'center' },
  card: { borderWidth: 1 },
  cardTitle: { fontWeight: '700', lineHeight: 20 },
});
