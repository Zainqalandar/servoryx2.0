import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import {
  ChevronRightIcon,
  DropletIcon,
  MapPinIcon,
  XIcon,
  ZapIcon,
} from '../../components/icons';
import { OfflineBanner } from '../../components/States';
import { SearchField } from '../../components/TextField';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { CityServiceCard } from './CityExploreCards';
import { useExplorePreference } from './explorePreference';
import type {
  CityService,
  DirectoryBranch,
  DirectoryMarker,
} from './discoveryApi';
import { DirectoryMap } from './DirectoryMap';
import { serviceTarget, type ExploreStack } from './navigation';
import {
  BackHeader,
  PageFooter,
  PublicList,
  RequestState,
  typeLabels,
} from './parts';
import {
  distinctBranches,
  useDirectoryMarkers,
  useDirectorySearch,
  useExploreServices,
} from './queries';

const debounceMs = 300;
const normalize = (value: string) =>
  value.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

export function BranchSearchScreen({
  navigation,
  route,
}: NativeStackScreenProps<ExploreStack, 'BranchSearch'>) {
  const { space, colors, sizes, radius } = useAppTheme();
  const { filters } = route.params;
  const preference = useExplorePreference();
  const [issue, setIssue] = useState(filters.issue);
  const [mapMode, setMapMode] = useState(false);
  const serviceList = useRef<FlatList<CityService>>(null);
  const [input, setInput] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [selection, setSelection] = useState<DirectoryMarker>();
  const [focus, setFocus] = useState<DirectoryMarker>();
  const [mapReady, setMapReady] = useState(false);
  const list = useRef<FlatList<DirectoryBranch>>(null);
  const online = useSession(state => state.online);
  const screenFocused = useIsFocused();
  const normalized = normalize(input);
  const term = normalized === submitted ? submitted : '';
  const tooLong = normalized.length > 160;
  const results = useDirectorySearch(mapMode && !tooLong ? term : '');
  const searchingServices = !mapMode && !tooLong && (!normalized || !!term);
  const services = useExploreServices(
    { ...filters, issue, q: term || undefined },
    searchingServices && Boolean(term || issue),
  );
  const firstPage = results.data?.pages[0];
  const items = useMemo(
    () =>
      distinctBranches(results.data?.pages.flatMap(page => page.items) ?? []),
    [results.data],
  );
  const locations = useDirectoryMarkers(
    term,
    firstPage?.items.length ? firstPage.match : undefined,
  );
  const pins = useMemo(
    () =>
      distinctBranches(locations.data?.pages.flatMap(page => page.items) ?? []),
    [locations.data],
  );
  const markers = locations.fetchNextPage;
  const isMarkerLoading =
    Boolean(firstPage?.items.length) &&
    (locations.isPending || locations.hasNextPage);
  const markerError = locations.isError;
  const markerComplete =
    results.isSuccess &&
    Boolean(firstPage) &&
    (!firstPage?.items.length ||
      (locations.isSuccess && !locations.hasNextPage));

  useEffect(() => {
    if (!normalized || tooLong || normalized === submitted) return;
    const timer = setTimeout(() => setSubmitted(normalized), debounceMs);
    return () => clearTimeout(timer);
  }, [normalized, submitted, tooLong]);

  useEffect(() => {
    if (
      !term ||
      !screenFocused ||
      !online ||
      !locations.hasNextPage ||
      locations.isFetching ||
      markerError
    )
      return;
    markers({ cancelRefetch: false });
  }, [
    locations.hasNextPage,
    locations.isFetching,
    markerError,
    markers,
    online,
    screenFocused,
    term,
  ]);

  function changeText(value: string) {
    setInput(value);
    if (normalize(value) !== normalized) {
      serviceList.current?.scrollToOffset({ offset: 0, animated: false });
      setSelection(undefined);
      setFocus(undefined);
      list.current?.scrollToOffset({ offset: 0, animated: false });
    }
    if (!normalize(value)) setSubmitted('');
  }
  function openCompany(branchId: string, companyId: string) {
    Keyboard.dismiss();
    navigation.push('CompanyProfile', {
      companyId,
      selectedBranchId: branchId,
      fromExplore: true,
    });
  }
  function showOnMap(branch: DirectoryBranch) {
    if (!branch.location || !mapReady) return;
    Keyboard.dismiss();
    const marker = {
      id: branch.id,
      name: branch.name,
      city: branch.city,
      companyId: branch.company.id,
      companyName: branch.company.name,
      businessType: branch.business.type,
      location: branch.location,
    };
    setSelection(marker);
    setFocus(marker);
    list.current?.scrollToOffset({ offset: 0, animated: true });
  }

  const searchLabel = mapMode
    ? 'City, company or branch name'
    : 'Search services or companies';
  const heading = (
    <View style={{ gap: space[12] }}>
      <BackHeader
        title="Search"
        titleVariant="title"
        inline
        onBack={navigation.goBack}
      />
      <View
        style={[
          styles.switcher,
          {
            backgroundColor: colors.surface,
            padding: space[4],
            borderRadius: radius.control,
          },
        ]}
      >
        {['Services', 'Branches & map'].map((label, index) => {
          const selected = mapMode === (index === 1);
          return (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => setMapMode(index === 1)}
              style={[
                styles.flex,
                styles.category,
                {
                  minHeight: sizes.touch,
                  borderRadius: radius.control,
                  backgroundColor: selected
                    ? colors.primarySoft
                    : colors.surface,
                },
              ]}
            >
              <AppText variant="label" color={selected ? 'primary' : 'ink'}>
                {label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
      <SearchField
        label={searchLabel}
        hideLabel
        placeholder={searchLabel}
        autoFocus={!filters.issue}
        value={input}
        onChangeText={changeText}
        maxLength={160}
        autoCorrect={false}
        submitBehavior="blurAndSubmit"
        error={tooLong ? 'Enter up to 160 characters.' : undefined}
        onSubmitEditing={() => {
          if (!tooLong) setSubmitted(normalized);
        }}
        trailing={
          input ? (
            <IconButton
              icon={XIcon}
              label={mapMode ? 'Clear branch search' : 'Clear service search'}
              onPress={() => changeText('')}
            />
          ) : undefined
        }
      />
    </View>
  );
  if (!mapMode) {
    const showResults = searchingServices && Boolean(issue || term);
    const offers = showResults ? services.items : [];
    const location = preference.data;
    return (
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <PublicList
          listRef={serviceList}
          heading={heading}
          bottomInset
          windowedFeed
          header={
            <View style={{ gap: space[8] }}>
              {!online && <OfflineBanner />}
              {issue && (
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Clear ${issue} filter`}
                  onPress={() => {
                    serviceList.current?.scrollToOffset({
                      offset: 0,
                      animated: false,
                    });
                    setIssue(undefined);
                  }}
                  style={[
                    styles.chip,
                    {
                      backgroundColor: colors.primarySoft,
                      borderRadius: radius.pill,
                      paddingHorizontal: space[12],
                      minHeight: sizes.touch,
                      gap: space[8],
                    },
                  ]}
                >
                  <AppText variant="label" color="primary">
                    {issue[0].toUpperCase() + issue.slice(1)}
                  </AppText>
                  <XIcon
                    size={sizes.smallIcon}
                    color={colors.primary}
                    accessible={false}
                  />
                </Pressable>
              )}
              {filters.businessType && (
                <AppText variant="meta">
                  {typeLabels[filters.businessType]} services
                </AppText>
              )}
            </View>
          }
          items={offers}
          identify={item => item.branchServiceId}
          render={({ item }) => (
            <CityServiceCard
              service={item}
              selectedCity={location?.city.name}
              openCompany={() => openCompany(item.branchId, item.company.id)}
              openChat={() => {
                Keyboard.dismiss();
                navigation.push('NewInquiry', {
                  ...serviceTarget(item),
                  fromCityExplore: true,
                });
              }}
              openService={() => {
                Keyboard.dismiss();
                navigation.push('ServiceDetail', {
                  ...serviceTarget(item),
                  fromCityExplore: true,
                  coverage:
                    location &&
                    normalize(location.city.name) === normalize(item.city)
                      ? location.area
                      : undefined,
                });
              }}
            />
          )}
          empty={
            !issue && !normalized ? (
              <AppText color="muted">
                Find services by name, company, branch or city.
              </AppText>
            ) : tooLong ? undefined : showResults && services.isSuccess ? (
              <AppText color="muted" accessibilityLiveRegion="polite">
                No matching services
              </AppText>
            ) : (
              <RequestState
                pending={online && (!showResults || services.isPending)}
                error={showResults ? services.error : null}
                label="services"
                retry={() => services.refetch()}
              />
            )
          }
          footer={
            online && offers.length ? (
              <PageFooter
                more={services.hasNextPage}
                pending={services.isFetchingNextPage}
                failed={services.isFetchNextPageError}
                load={() => services.fetchNextPage({ cancelRefetch: false })}
              />
            ) : undefined
          }
        />
      </KeyboardAvoidingView>
    );
  }

  const header = (
    <View style={{ gap: space[12] }}>
      {!online ? <OfflineBanner /> : null}
      <DirectoryMap
        active={screenFocused}
        scope={normalized ? submitted : ''}
        markers={pins}
        complete={!normalized || markerComplete}
        online={online}
        selected={selection}
        focus={focus}
        onSelect={setSelection}
        onClearSelection={() => {
          setSelection(undefined);
          setFocus(undefined);
        }}
        onOpen={branch => openCompany(branch.id, branch.companyId)}
        onReady={setMapReady}
      />
      {mapReady && markerError ? (
        <View style={[styles.wrap, { gap: space[8] }]}>
          <AppText variant="meta" color="muted" style={styles.grow}>
            {pins.length
              ? 'Some branch locations could not load.'
              : 'Branch locations could not load.'}
          </AppText>
          <Button
            label="Retry locations"
            variant="secondary"
            onPress={() => {
              if (locations.isFetchNextPageError)
                markers({ cancelRefetch: false });
              else locations.refetch();
            }}
          />
        </View>
      ) : mapReady && online && isMarkerLoading ? (
        <AppText variant="meta" color="muted" accessibilityLiveRegion="polite">
          Loading locations…
        </AppText>
      ) : null}
      {items.length ? (
        <View style={[styles.wrap, { gap: space[8] }]}>
          <AppText
            variant="section"
            accessibilityRole="header"
            style={styles.grow}
          >
            {firstPage?.city
              ? `Branches in ${firstPage.city}`
              : 'Search results'}
          </AppText>
          <AppText
            variant="meta"
            color="muted"
            accessibilityLiveRegion="polite"
          >
            {results.hasNextPage
              ? `${items.length} shown`
              : `${items.length} ${items.length === 1 ? 'branch' : 'branches'}`}
          </AppText>
        </View>
      ) : null}
    </View>
  );

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <PublicList
        listRef={list}
        heading={heading}
        header={header}
        bottomInset
        items={items}
        identify={branch => branch.id}
        render={({ item }) => (
          <DirectoryResult
            branch={item}
            selected={selection?.id === item.id}
            open={() => openCompany(item.id, item.company.id)}
            showOnMap={
              online && mapReady && item.location
                ? () => showOnMap(item)
                : undefined
            }
          />
        )}
        empty={
          !normalized ? (
            <AppText color="muted">Find branches across Pakistan.</AppText>
          ) : tooLong ? undefined : results.isSuccess ? (
            <View style={{ gap: space[8] }}>
              <AppText variant="subtitle" accessibilityRole="header">
                No branches found
              </AppText>
              <AppText color="muted">
                Try a different city, company or branch name.
              </AppText>
            </View>
          ) : (
            <RequestState
              pending={online && (!term || results.isPending)}
              error={results.error}
              label="branches"
              retry={() => {
                results.refetch();
              }}
            />
          )
        }
        footer={
          items.length ? (
            <>
              {results.isError && !results.isFetchNextPageError ? (
                <RequestState
                  pending={false}
                  error={results.error}
                  label="branches"
                  retry={() => {
                    results.refetch();
                  }}
                />
              ) : null}
              <PageFooter
                more={results.hasNextPage}
                pending={results.isFetchingNextPage}
                failed={results.isFetchNextPageError}
                load={() => {
                  results.fetchNextPage({ cancelRefetch: false });
                }}
              />
            </>
          ) : undefined
        }
      />
    </KeyboardAvoidingView>
  );
}

function DirectoryResult({
  branch,
  selected,
  open,
  showOnMap,
}: {
  branch: DirectoryBranch;
  selected: boolean;
  open: () => void;
  showOnMap?: () => void;
}) {
  const { colors, radius, sizes, space, motion } = useAppTheme();
  const plumbing = branch.business.type === 'PLUMBING';
  const TypeIcon = plumbing ? DropletIcon : ZapIcon;
  const category = typeLabels[branch.business.type];
  return (
    <View
      style={[
        styles.result,
        {
          padding: space[8],
          gap: space[4],
          borderRadius: radius.card,
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primarySoft : colors.surface,
        },
      ]}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View company ${branch.company.name}, ${branch.name}`}
        accessibilityHint={`${branch.city}. ${category}.`}
        accessibilityState={{ selected }}
        onPress={open}
        style={({ pressed }) => [
          styles.open,
          {
            gap: space[12],
            minHeight: sizes.touch,
            padding: space[4],
            opacity: pressed ? motion.pressedOpacity : 1,
          },
        ]}
      >
        <View
          style={[
            styles.category,
            {
              width: space[40],
              height: space[40],
              borderRadius: radius.control,
              backgroundColor: plumbing
                ? colors.plumbingSoft
                : colors.electricalSoft,
            },
          ]}
        >
          <TypeIcon
            size={sizes.smallIcon}
            color={plumbing ? colors.plumbing : colors.electrical}
            accessible={false}
          />
        </View>
        <View style={styles.grow}>
          <AppText variant="subtitle">{branch.name}</AppText>
          <AppText variant="meta" color="muted">
            {branch.company.name}
          </AppText>
          <AppText variant="meta" color="muted">
            {branch.city} · {category}
          </AppText>
          {!branch.location ? (
            <AppText variant="meta" color="muted">
              Location unavailable
            </AppText>
          ) : null}
        </View>
        {!showOnMap ? (
          <ChevronRightIcon
            size={sizes.smallIcon}
            color={colors.muted}
            accessible={false}
          />
        ) : null}
      </Pressable>
      {showOnMap ? (
        <IconButton
          icon={MapPinIcon}
          label={`Show ${branch.name} on map`}
          onPress={showOnMap}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  grow: { flex: 1 },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  switcher: { flexDirection: 'row' },
  chip: { flexDirection: 'row', alignSelf: 'flex-start', alignItems: 'center' },
  result: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  category: { alignItems: 'center', justifyContent: 'center' },
});
