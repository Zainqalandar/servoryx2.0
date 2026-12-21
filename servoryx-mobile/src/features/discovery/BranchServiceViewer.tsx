import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useQuery } from '@tanstack/react-query';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FlagIcon,
  InfoIcon,
} from '../../components/icons';
import { Screen } from '../../components/Screen';
import { Sheet } from '../../components/Sheet';
import { OfflineBanner, UnavailableState } from '../../components/States';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { useReportAction } from '../admin/ReportLinks';
import { selectedOffering } from '../inquiries/InquiryChooser';
import { BranchDetailsSheet } from './BranchDetailsSheet';
import { BranchServiceSlide } from './BranchServiceSlide';
import { discoveryApi, type PublicService } from './discoveryApi';
import type { ExploreStack } from './navigation';
import { BackHeader, isUnavailable, RequestState } from './parts';
import { useBranchServices } from './useBranchServices';

function PagingControls({
  index,
  count,
  more,
  goTo,
}: {
  index: number;
  count: number;
  more: boolean;
  goTo: (position: number) => void;
}) {
  const { colors, space, sizes, radius, motion } = useAppTheme();
  const { width } = useWindowDimensions();
  const marks = Math.min(count, width < 360 ? 5 : 7);
  const first = Math.max(
    0,
    Math.min(index - Math.floor(marks / 2), count - marks),
  );
  function arrow(next: boolean) {
    const Icon = next ? ChevronRightIcon : ChevronLeftIcon;
    const target = next ? index + 1 : index - 1;
    const disabled = target < 0 || target >= count;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={next ? 'Next service' : 'Previous service'}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => goTo(target)}
        style={({ pressed }) => [
          styles.arrow,
          {
            width: sizes.touch,
            height: sizes.touch,
            borderRadius: radius.pill,
            backgroundColor: disabled
              ? colors.disabledSurface
              : colors.featureProgress,
            opacity: pressed ? motion.pressedOpacity : 1,
          },
        ]}
      >
        <Icon
          color={disabled ? colors.disabledInk : colors.exploreHeader}
          opacity={disabled ? 0.55 : 1}
          size={sizes.icon}
          strokeWidth={2.6}
          accessible={false}
        />
      </Pressable>
    );
  }
  return (
    <View style={[styles.row, { gap: space[8] }]}>
      {arrow(false)}
      <View style={styles.progress}>
        <AppText accessibilityLiveRegion="polite" style={styles.counter}>
          {'Service ' + (index + 1) + ' of ' + count + (more ? '+' : '')}
        </AppText>
        <View style={styles.row}>
          {Array.from({ length: marks }, (_, offset) => {
            const position = first + offset;
            const selected = position === index;
            return (
              <Pressable
                key={position}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={'Go to service ' + (position + 1)}
                onPress={() => goTo(position)}
                hitSlop={{ top: space[4], bottom: space[12] }}
                style={[
                  styles.arrow,
                  {
                    height: space[24],
                    width: selected ? space[40] : space[20],
                  },
                ]}
              >
                <View
                  style={{
                    width: selected ? space[24] : space[8],
                    height: space[8],
                    borderRadius: radius.pill,
                    backgroundColor: selected ? colors.primary : colors.border,
                  }}
                />
              </Pressable>
            );
          })}
        </View>
      </View>
      {arrow(true)}
    </View>
  );
}

export function BranchServiceViewer({
  navigation,
  route,
}: NativeStackScreenProps<ExploreStack, 'BranchServiceViewer'>) {
  const { branchId, companyId, businessId, search, branchServiceId } =
    route.params;
  const { width } = useWindowDimensions();
  const { colors, space } = useAppTheme();
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const online = useSession(state => state.online);
  const report = useReportAction();
  const [sheet, setSheet] = useState<'options' | 'details'>();
  const [activeId, setActiveId] = useState(branchServiceId);
  const list = useRef<FlatList<PublicService>>(null);
  const { branch, profile, page, services, error, retry } = useBranchServices(
    route.params,
    search,
  );
  const position = services.findIndex(
    item => item.branchServiceId === activeId,
  );
  const selected = services[position];
  const serviceId = selected?.serviceId;
  // Only the settled page is a service view. Neighbouring slides use catalogue data.
  const detail = useQuery({
    queryKey: ['discovery', 'service', branchId, serviceId],
    queryFn: ({ signal }) => discoveryApi.service(branchId, serviceId!, signal),
    enabled: !!serviceId && focused && online,
  });
  const current =
    detail.data &&
    detail.data.serviceId === serviceId &&
    detail.data.branchServiceId === activeId &&
    detail.data.branchId === branchId &&
    detail.data.businessId === businessId &&
    detail.data.companyId === companyId &&
    !isUnavailable(detail.error)
      ? detail.data
      : undefined;

  // Keep the same offering in view if a catalogue refresh changes its position.
  const visibleIndex = useRef(position);
  useEffect(() => {
    if (position >= 0 && position !== visibleIndex.current) {
      list.current?.scrollToIndex({ index: position, animated: false });
      visibleIndex.current = position;
    }
  }, [position]);
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = page;
  const nearEnd = position >= 0 && position >= services.length - 2;
  useEffect(() => {
    if (
      focused &&
      online &&
      nearEnd &&
      hasNextPage &&
      !error &&
      !isFetching &&
      !isFetchNextPageError
    ) {
      fetchNextPage();
    }
  }, [
    focused,
    online,
    nearEnd,
    hasNextPage,
    error,
    isFetching,
    isFetchNextPageError,
    fetchNextPage,
  ]);

  function goTo(index: number) {
    if (!services[index] || position === index) return;
    visibleIndex.current = index;
    setActiveId(services[index].branchServiceId);
    list.current?.scrollToIndex({ index, animated: !reduced });
  }
  if (!branch || !selected) {
    const pending = profile.isPending || (!!branch && page.isPending);
    return (
      <Screen style={{ gap: space[16] }}>
        <BackHeader onBack={navigation.goBack} inline title="Branch services" />
        {!online ? <OfflineBanner /> : null}
        <RequestState
          pending={online && pending}
          error={error}
          retry={retry}
          label="branch services"
        />
        {!pending && !error ? (
          <UnavailableState
            title="Service unavailable"
            message="Go back to choose another service."
          />
        ) : null}
      </Screen>
    );
  }

  const unavailable =
    isUnavailable(detail.error) || (detail.isSuccess && !current);
  const problem = unavailable ? (
    <UnavailableState
      title="Service unavailable"
      message="Choose another service from this branch."
    />
  ) : detail.error || error ? (
    <RequestState
      pending={false}
      label="service details"
      error={detail.error ?? error}
      retry={() => {
        if (error) retry();
        if (detail.error) detail.refetch();
      }}
    />
  ) : undefined;
  const canMessage =
    online && focused && !problem && current && !detail.isFetching;
  return (
    <View style={[styles.fill, { backgroundColor: colors.feature }]}>
      {focused ? <StatusBar barStyle="light-content" /> : null}
      <FlatList
        key={width}
        testID="branch-service-pager"
        ref={list}
        horizontal
        pagingEnabled
        directionalLockEnabled
        showsHorizontalScrollIndicator={false}
        data={services}
        keyExtractor={item => item.branchServiceId}
        initialScrollIndex={position}
        initialNumToRender={3}
        maxToRenderPerBatch={3}
        windowSize={5}
        getItemLayout={(_, index) => ({
          length: width,
          offset: width * index,
          index,
        })}
        onMomentumScrollEnd={({ nativeEvent }) => {
          const index = Math.round(nativeEvent.contentOffset.x / width);
          if (services[index]) {
            visibleIndex.current = index;
            setActiveId(services[index].branchServiceId);
          }
        }}
        renderItem={({ item, index }) => {
          const active = item.branchServiceId === activeId;
          const service = active && current ? current : item;
          return (
            <BranchServiceSlide
              active={active}
              branch={branch}
              service={service}
              online={online}
              problem={active ? problem : undefined}
              back={navigation.goBack}
              options={() => setSheet('options')}
              company={() =>
                navigation.push('CompanyProfile', {
                  companyId,
                  selectedBranchId: branchId,
                })
              }
              message={
                active && canMessage
                  ? () =>
                      navigation.push(
                        'NewInquiry',
                        selectedOffering(branch, service),
                      )
                  : undefined
              }
            >
              {index === services.length - 1 && isFetchNextPageError ? (
                <Button
                  compact
                  variant="ghost"
                  label="Retry loading more services"
                  onPress={() => fetchNextPage()}
                />
              ) : null}
              <PagingControls
                index={index}
                count={services.length}
                more={hasNextPage}
                goTo={goTo}
              />
            </BranchServiceSlide>
          );
        }}
      />
      <Sheet
        title="Service options"
        visible={sheet === 'options'}
        onClose={() =>
          setSheet(value => (value === 'options' ? undefined : value))
        }
      >
        <Button
          label="View branch details"
          variant="secondary"
          icon={InfoIcon}
          onPress={() => setSheet('details')}
        />
        {report ? (
          <Button
            label="Report service"
            variant="ghost"
            icon={FlagIcon}
            onPress={() => {
              setSheet(undefined);
              report({
                targetType: 'SERVICE',
                targetId: selected.serviceId,
                contextId: branchId,
                title: selected.name,
              });
            }}
          />
        ) : null}
      </Sheet>
      <BranchDetailsSheet
        visible={sheet === 'details'}
        branch={branch}
        onClose={() => setSheet(undefined)}
        map={() => {
          setSheet(undefined);
          navigation.push('CompanyProfile', {
            companyId,
            selectedBranchId: branchId,
            openMapAtBranch: true,
          });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  arrow: { alignItems: 'center', justifyContent: 'center' },
  progress: { alignItems: 'center', flex: 1 },
  counter: { fontWeight: '700', textAlign: 'center' },
});
