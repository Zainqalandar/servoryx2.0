import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  type FlatList,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  useAnimatedValue,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  FlagIcon,
  InfoIcon,
  ListIcon,
  MessageSquareIcon,
} from '../../components/icons';
import { NativeBottomSheet } from '../../components/NativeBottomSheet';
import { Screen } from '../../components/Screen';
import {
  EmptyState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { useReportAction } from '../admin/ReportLinks';
import { selectedOffering } from '../inquiries/InquiryChooser';
import { BranchDetails } from './BranchDetailsSheet';
import { BranchServiceList } from './BranchServiceList';
import {
  BranchServiceSlide,
  ServiceHeader,
  ServiceCompany,
} from './BranchServiceSlide';
import type { PublicService } from './discoveryApi';
import { MoreFromBranch } from './MoreFromBranch';
import { serviceTarget, type ExploreStack } from './navigation';
import { BackHeader, isUnavailable, RequestState } from './parts';
import { ServiceViewerSkeleton } from './ServiceViewerSkeleton';
import { useViewerServices } from './useViewerServices';

function PagingControls({
  index,
  count,
  more,
  goTo,
  scrollX,
  reduced,
}: {
  index: number;
  scrollX: Animated.Value;
  reduced: boolean;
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
  const step = space[24];
  const last = first + marks - 1;
  const indicatorX =
    reduced || marks < 2
      ? (index - first) * step
      : scrollX.interpolate({
          inputRange: [first * width, last * width],
          outputRange: [0, (marks - 1) * step],
          extrapolate: 'clamp',
        });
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
            transform: [{ scale: pressed && !reduced ? 0.93 : 1 }],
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
                style={[styles.arrow, { height: space[24], width: space[24] }]}
              >
                <View
                  style={{
                    width: space[8],
                    height: space[8],
                    borderRadius: radius.pill,
                    backgroundColor: colors.border,
                  }}
                />
              </Pressable>
            );
          })}
          <Animated.View
            pointerEvents="none"
            style={[
              styles.indicator,
              {
                width: step,
                height: space[8],
                borderRadius: radius.pill,
                backgroundColor: colors.primary,
                transform: [{ translateX: indicatorX }],
              },
            ]}
          />
        </View>
      </View>
      {arrow(true)}
    </View>
  );
}

export function BranchServiceViewer({
  navigation,
  route,
}: NativeStackScreenProps<
  ExploreStack,
  'BranchServiceViewer' | 'ServiceDetail'
>) {
  const { branchId, companyId } = route.params;
  const { width, height, fontScale } = useWindowDimensions();
  const { colors, space, sizes } = useAppTheme();
  const insets = useSafeAreaInsets();
  const gutter = Math.max(
    insets.left,
    insets.right,
    (width - sizes.content) / 2,
    space[16],
  );
  const short = height / fontScale < 610;
  const reduced = useReducedMotion();
  const focused = useIsFocused();
  const online = useSession(state => state.online);
  const report = useReportAction();
  const [sheet, setSheet] = useState<'options' | 'details' | 'services'>();
  const list = useRef<FlatList<PublicService>>(null);
  const {
    branch,
    profile,
    page,
    services,
    activeId,
    setActiveId,
    chooseService,
    error,
    retry,
    position,
    selected,
    current,
    detail,
    direct,
  } = useViewerServices(route.params, focused && online);
  const scrollX = useAnimatedValue(Math.max(0, position) * width);
  const moving = useRef(false);
  const title = direct ? 'Service details' : 'Branch services';
  const dockStyle = {
    paddingHorizontal: gutter,
    paddingBottom: Math.max(insets.bottom, space[12]),
    gap: space[12],
    backgroundColor: colors.surface,
  };
  const servedArea =
    direct?.coverage &&
    branch?.serviceAreas.find(
      area =>
        area.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase() ===
        direct.coverage?.key,
    );

  // Keep the same offering in view if a catalogue refresh changes its position.
  const visibleIndex = useRef(position);
  const previousWidth = useRef(width);
  useEffect(() => {
    if (
      position >= 0 &&
      (position !== visibleIndex.current || previousWidth.current !== width)
    ) {
      visibleIndex.current = position;
      previousWidth.current = width;
      moving.current = false;
      scrollX.setValue(position * width);
      list.current?.scrollToIndex({ index: position, animated: false });
    }
  }, [position, width, scrollX]);
  const { hasNextPage, isFetching, isFetchNextPageError, fetchNextPage } = page;
  const nearEnd = position >= 0 && position >= services.length - 2;
  useEffect(() => {
    if (
      focused &&
      online &&
      nearEnd &&
      hasNextPage &&
      !error &&
      !page.isError &&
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
    page.isError,
    isFetching,
    isFetchNextPageError,
    fetchNextPage,
  ]);

  function beginMove() {
    moving.current = true;
  }

  function settle(index: number) {
    moving.current = false;
    if (!services[index]) return;
    visibleIndex.current = index;
    setActiveId(services[index].branchServiceId);
  }

  function goTo(index: number) {
    if (
      moving.current ||
      !list.current ||
      !services[index] ||
      position === index
    )
      return;
    if (reduced) {
      list.current.scrollToIndex({ index, animated: false });
      settle(index);
      return;
    }
    beginMove();
    list.current.scrollToIndex({ index, animated: true });
  }
  function closeSheet() {
    setSheet(undefined);
  }
  function openServices() {
    if (!moving.current) setSheet('services');
  }
  const modal = branch ? (
    <NativeBottomSheet
      visible={!!sheet}
      title={
        sheet === 'services'
          ? 'All services'
          : sheet === 'options'
          ? 'Service options'
          : 'Branch details'
      }
      list={sheet === 'services'}
      onClose={closeSheet}
    >
      {sheet === 'services' && selected ? (
        <BranchServiceList
          scope={route.params}
          activeId={selected.branchServiceId}
          select={item => {
            chooseService(item);
            closeSheet();
          }}
        />
      ) : sheet === 'options' ? (
        <>
          <Button label="All services" icon={ListIcon} onPress={openServices} />
          <Button
            label="View branch details"
            variant="secondary"
            icon={InfoIcon}
            onPress={() => setSheet('details')}
          />
          {report && selected ? (
            <Button
              label="Report service"
              variant="ghost"
              icon={FlagIcon}
              onPress={() => {
                closeSheet();
                report({
                  targetType: 'SERVICE',
                  targetId: selected.serviceId,
                  contextId: branchId,
                  title: selected.name,
                });
              }}
            />
          ) : null}
        </>
      ) : sheet === 'details' ? (
        <BranchDetails
          branch={branch}
          onClose={closeSheet}
          map={() => {
            closeSheet();
            navigation.push('CompanyProfile', {
              companyId,
              selectedBranchId: branchId,
              openMapAtBranch: true,
            });
          }}
        />
      ) : null}
    </NativeBottomSheet>
  ) : null;
  if (!branch || !selected) {
    const failure = error ?? (direct ? detail.error : null);
    const pending =
      !failure &&
      (profile.isPending ||
        (!!branch && (direct ? detail.isPending : page.isPending)));
    const label = direct ? 'service details' : 'branch services';
    if (online && pending)
      return (
        <View style={[styles.fill, { backgroundColor: colors.feature }]}>
          {focused ? <StatusBar barStyle="light-content" /> : null}
          <ServiceHeader
            title={title}
            back={navigation.goBack}
            gutter={gutter}
          />
          <ServiceViewerSkeleton
            label={`Loading ${label}`}
            gutter={gutter}
            dockStyle={dockStyle}
            reduced={reduced || !focused}
          />
        </View>
      );
    return (
      <Screen style={{ gap: space[16] }}>
        <BackHeader onBack={navigation.goBack} inline title={title} />
        {!online ? <OfflineBanner /> : null}
        <RequestState
          pending={false}
          error={failure}
          retry={() => {
            retry();
            if (direct && detail.error) detail.refetch();
          }}
          label={label}
        />
        {!direct && branch && page.isSuccess && !services.length ? (
          <EmptyState
            title="No available services"
            message="Choose another branch to see its services."
          />
        ) : !pending && !failure ? (
          <UnavailableState
            title="Service unavailable"
            message="Go back to choose another service."
          />
        ) : null}
        {branch && !pending ? (
          <Button
            label="View branch details"
            icon={InfoIcon}
            variant="secondary"
            onPress={() => setSheet('details')}
          />
        ) : null}
        {modal}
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
  const checking = online && focused && !problem && detail.isFetching;
  const canMessage = online && focused && !problem && !!current && !checking;
  const company = (
    <ServiceCompany
      branch={branch}
      fromExplore={direct?.fromCityExplore}
      open={() =>
        navigation.push('CompanyProfile', {
          companyId,
          selectedBranchId: branchId,
          fromExplore: direct?.fromCityExplore,
        })
      }
    />
  );
  const dock = (
    <View style={dockStyle}>
      {position === services.length - 1 && isFetchNextPageError ? (
        <Button
          compact
          variant="ghost"
          label="Retry loading more services"
          onPress={() => fetchNextPage()}
        />
      ) : null}
      <PagingControls
        index={position}
        count={services.length}
        more={hasNextPage}
        goTo={goTo}
        scrollX={scrollX}
        reduced={reduced}
      />
      <Button
        label="Message company"
        icon={MessageSquareIcon}
        loading={checking}
        disabled={!canMessage && !checking}
        onPress={() => {
          if (!moving.current && current && canMessage)
            navigation.push('NewInquiry', {
              ...selectedOffering(branch, current),
              fromCityExplore: direct?.fromCityExplore,
            });
        }}
      />
    </View>
  );
  return (
    <View style={[styles.fill, { backgroundColor: colors.feature }]}>
      {focused ? <StatusBar barStyle="light-content" /> : null}
      <View
        style={styles.fill}
        accessibilityElementsHidden={!!sheet}
        importantForAccessibility={sheet ? 'no-hide-descendants' : 'auto'}
      >
        <ServiceHeader
          title={title}
          back={navigation.goBack}
          options={() => {
            if (!moving.current) setSheet('options');
          }}
          gutter={gutter}
        />
        <Animated.FlatList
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
          scrollEventThrottle={16}
          onScroll={Animated.event(
            [{ nativeEvent: { contentOffset: { x: scrollX } } }],
            { useNativeDriver: true },
          )}
          onScrollBeginDrag={beginMove}
          onScrollEndDrag={({ nativeEvent }) => {
            // A drag released exactly on a page can finish without momentum.
            const x = nativeEvent.contentOffset.x;
            const index = Math.round(x / width);
            if (
              Math.abs(x - index * width) < 1 &&
              Math.abs((nativeEvent.targetContentOffset?.x ?? x) - x) < 1 &&
              !nativeEvent.velocity?.x
            )
              settle(index);
          }}
          onMomentumScrollEnd={({ nativeEvent }) =>
            settle(Math.round(nativeEvent.contentOffset.x / width))
          }
          renderItem={({ item, index }) => {
            const active = item.branchServiceId === activeId;
            return (
              <BranchServiceSlide
                active={active}
                servedArea={servedArea}
                branch={branch}
                service={active && current ? current : item}
                online={online}
                problem={active ? problem : undefined}
                index={index}
                scrollX={scrollX}
                reduced={reduced}
                gutter={gutter}
              >
                <View
                  style={{
                    paddingHorizontal: gutter,
                    paddingBottom: space[16],
                    gap: space[16],
                  }}
                >
                  {company}
                  {active && !problem ? (
                    <MoreFromBranch
                      branch={branch}
                      services={services
                        .filter(service => service.branchServiceId !== activeId)
                        .slice(0, 4)}
                      pending={page.isPending}
                      error={page.isFetchNextPageError ? null : page.error}
                      retry={() => page.refetch()}
                      openService={next =>
                        navigation.push('ServiceDetail', {
                          ...serviceTarget(next),
                          coverage: direct?.coverage,
                          fromCityExplore: direct?.fromCityExplore,
                        })
                      }
                      viewAll={openServices}
                    />
                  ) : null}
                </View>
              </BranchServiceSlide>
            );
          }}
        />
        {short ? (
          <ScrollView
            style={[
              styles.shortDock,
              { maxHeight: height * 0.45, backgroundColor: colors.surface },
            ]}
            contentContainerStyle={{ paddingTop: space[8] }}
          >
            {dock}
          </ScrollView>
        ) : (
          dock
        )}
      </View>
      {modal}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  shortDock: { flexGrow: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  indicator: { position: 'absolute', left: 0 },
  arrow: { alignItems: 'center', justifyContent: 'center' },
  progress: { alignItems: 'center', flex: 1 },
  counter: { fontWeight: '700', textAlign: 'center' },
});
