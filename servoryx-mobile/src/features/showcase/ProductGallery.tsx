import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StatusBar,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  EllipsisIcon,
  FlagIcon,
  PackageIcon,
  RotateCcwIcon,
  type LucideIcon,
} from '../../components/icons';
import { NativeBottomSheet } from '../../components/NativeBottomSheet';
import {
  EmptyState,
  ErrorState,
  OfflineBanner,
  Skeleton,
  UnavailableState,
} from '../../components/States';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { useReportAction } from '../admin/ReportLinks';
import { formattedPrice, PageFooter, PublicPhoto } from '../discovery/parts';
import { usePublicProducts } from './usePublicProducts';
import { type ShowcaseItem, type ShowcaseTarget } from './api';

function GalleryButton({
  label,
  icon: Icon,
  press,
  disabled = false,
  boxed = false,
}: {
  label: string;
  icon: LucideIcon;
  press: () => void;
  disabled?: boolean;
  boxed?: boolean;
}) {
  const { colors, sizes, radius, motion } = useAppTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={press}
      style={({ pressed }) => [
        styles.center,
        {
          width: sizes.touch,
          height: sizes.touch,
          borderRadius: radius.control,
          backgroundColor: boxed ? colors.productControl : colors.transparent,
          borderWidth: boxed ? StyleSheet.hairlineWidth : 0,
          borderColor: colors.photoBorder,
          opacity: disabled ? 0.4 : pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <Icon size={sizes.icon} color={colors.onFeature} accessible={false} />
    </Pressable>
  );
}

export function PublicShowcaseScreen({
  route,
  navigation,
}: NativeStackScreenProps<AppStack, 'PublicShowcase'>) {
  return (
    <ProductGallery
      key={route.params.targetId}
      target={route.params}
      back={navigation.goBack}
    />
  );
}

function ProductGallery({
  target,
  back,
}: {
  target: ShowcaseTarget;
  back: () => void;
}) {
  const { colors, space, sizes, radius } = useAppTheme();
  const reduced = useReducedMotion();
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const gutter = Math.max(
    space[16],
    insets.left,
    insets.right,
    (width - sizes.content) / 2,
  );
  const pageWidth = Math.max(1, width - 2 * gutter);
  const photoHeight = Math.min(pageWidth, height * 0.48);
  const thumbSize = Math.max(
    sizes.touch,
    Math.min((pageWidth - 2 * space[8]) / 3, height * 0.15),
  );
  const thumbStep = thumbSize + space[8];
  const online = useSession(state => state.online);
  const focused = useIsFocused();
  const report = useReportAction();
  const [options, setOptions] = useState(false);
  const photos = useRef<FlatList<ShowcaseItem>>(null);
  const thumbs = useRef<FlatList<ShowcaseItem>>(null);
  const body = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const dragging = useRef(false);
  const visualIndex = useRef(0);
  const {
    page,
    detail,
    products,
    position,
    selected,
    active,
    listFailed,
    listUnavailable,
    canBrowse,
    itemUnavailable,
    setSelectedId,
  } = usePublicProducts(target, focused, online);
  const { hasNextPage, fetchNextPage } = page;
  const showOptions = canBrowse && focused && options;
  useEffect(() => {
    if (!canBrowse) return;
    // Re-align the photo if a refresh reorders the catalogue.
    if (visualIndex.current !== position) {
      visualIndex.current = position;
      photos.current?.scrollToOffset({
        offset: position * pageWidth,
        animated: false,
      });
    }
    thumbs.current?.scrollToOffset({
      offset: Math.max(0, position * thumbStep - (pageWidth - thumbSize) / 2),
      animated: false,
    });
    body.current?.scrollTo({ y: 0, animated: false });
  }, [canBrowse, position, pageWidth, thumbSize, thumbStep]);

  function choose(index: number) {
    if (!products[index]) return;
    dragging.current = false;
    visualIndex.current = index;
    photos.current?.scrollToOffset({
      offset: index * pageWidth,
      animated: !reduced,
    });
    setSelectedId(products[index].id);
  }
  function settle(offset: number) {
    if (!dragging.current) return;
    const index = Math.round(offset / pageWidth);
    if (!products[index]) return;
    dragging.current = false;
    visualIndex.current = index;
    setSelectedId(products[index].id);
  }
  function refresh() {
    page.refetch();
    if (canBrowse) detail.refetch();
  }

  return (
    <View
      style={[
        styles.fill,
        {
          backgroundColor: colors.productCanvas,
          paddingHorizontal: gutter,
          paddingTop: insets.top + space[4],
          paddingBottom: Math.max(insets.bottom, space[8]),
        },
      ]}
    >
      {focused ? <StatusBar barStyle="light-content" /> : null}
      <View
        style={styles.fill}
        accessibilityElementsHidden={showOptions}
        importantForAccessibility={showOptions ? 'no-hide-descendants' : 'auto'}
      >
        <View
          style={[styles.row, { gap: space[4], paddingVertical: space[8] }]}
        >
          <GalleryButton label="Go back" icon={ChevronLeftIcon} press={back} />
          <View style={styles.fill}>
            <AppText
              variant="title"
              color="onFeature"
              accessibilityRole="header"
            >
              Products
            </AppText>
            {!listUnavailable && !listFailed && page.data ? (
              <AppText color="featureMuted">
                {page.data.pages[0].scopeName}
              </AppText>
            ) : null}
          </View>
          {canBrowse ? (
            <GalleryButton
              label="Product options"
              icon={EllipsisIcon}
              press={() => setOptions(true)}
            />
          ) : null}
        </View>
        <ScrollView
          ref={body}
          directionalLockEnabled
          style={styles.fill}
          contentContainerStyle={{ gap: space[12], paddingBottom: space[16] }}
          refreshControl={
            online && !listUnavailable ? (
              <RefreshControl
                refreshing={page.isRefetching && !page.isFetchingNextPage}
                onRefresh={refresh}
                tintColor={colors.featureProgress}
              />
            ) : undefined
          }
        >
          {!online ? <OfflineBanner /> : null}
          {listUnavailable ? (
            <UnavailableState
              title="Listing unavailable"
              message="Return to Explore to find an available business."
            />
          ) : listFailed ? (
            <ErrorState
              title="Could not load products"
              message="Check your connection and try again."
              onRetry={refresh}
            />
          ) : !selected ? (
            page.isPending ? (
              online && <Skeleton label="Loading products" />
            ) : (
              <EmptyState
                title="No products yet"
                message="Published products will appear here."
              />
            )
          ) : (
            <>
              <FlatList
                key={pageWidth}
                ref={photos}
                testID="product-photo-pager"
                horizontal
                pagingEnabled
                directionalLockEnabled
                showsHorizontalScrollIndicator={false}
                data={products}
                keyExtractor={item => item.id}
                initialScrollIndex={position}
                initialNumToRender={1}
                maxToRenderPerBatch={3}
                windowSize={3}
                getItemLayout={(_, index) => ({
                  index,
                  length: pageWidth,
                  offset: index * pageWidth,
                })}
                onScrollBeginDrag={() => {
                  dragging.current = true;
                }}
                onScrollEndDrag={({ nativeEvent }) => {
                  const x = nativeEvent.contentOffset.x;
                  if (
                    !nativeEvent.velocity?.x &&
                    Math.abs(x - Math.round(x / pageWidth) * pageWidth) < 1 &&
                    Math.abs((nativeEvent.targetContentOffset?.x ?? x) - x) < 1
                  )
                    settle(x);
                }}
                onMomentumScrollEnd={({ nativeEvent }) =>
                  settle(nativeEvent.contentOffset.x)
                }
                renderItem={({ item, index }) => (
                  <View
                    style={{ width: pageWidth, height: photoHeight }}
                    accessibilityElementsHidden={index !== position}
                    importantForAccessibility={
                      index !== position ? 'no-hide-descendants' : 'auto'
                    }
                  >
                    {index === position &&
                    (itemUnavailable || detail.isError) ? null : (
                      <PublicPhoto
                        media={index === position ? active.image : item.image}
                        title={item.name}
                        fit="contain"
                        fill
                        edgeToEdge
                        showFailure={index === position}
                        placeholder={PackageIcon}
                      />
                    )}
                  </View>
                )}
                style={
                  itemUnavailable || detail.isError ? styles.hidden : undefined
                }
              />
              <View style={[styles.row, styles.split]}>
                <GalleryButton
                  boxed
                  icon={ChevronLeftIcon}
                  label="Previous product"
                  disabled={position === 0}
                  press={() => choose(position - 1)}
                />
                <AppText
                  color="onFeature"
                  variant="subtitle"
                  accessibilityLiveRegion="polite"
                >
                  {position + 1} of {products.length}
                  {hasNextPage ? '+' : ''}
                </AppText>
                <GalleryButton
                  boxed
                  icon={ChevronRightIcon}
                  label="Next product"
                  disabled={position >= products.length - 1}
                  press={() => choose(position + 1)}
                />
              </View>
              {itemUnavailable ? (
                <UnavailableState
                  title="Product unavailable"
                  message="Browse the other products from this business."
                />
              ) : detail.isError ? (
                <ErrorState
                  title="Could not load product details"
                  message="Check your connection and try again."
                  onRetry={() => detail.refetch()}
                />
              ) : (
                <View style={{ gap: space[4] }}>
                  <AppText
                    variant="display"
                    color="onFeature"
                    accessibilityRole="header"
                  >
                    {active.name}
                  </AppText>
                  <AppText
                    variant="section"
                    color={active.price ? 'featureProgress' : 'featureMuted'}
                  >
                    {active.price
                      ? formattedPrice(active.price)
                      : 'Price not listed'}
                  </AppText>
                  <AppText color="onFeature" style={{ marginTop: space[4] }}>
                    {active.description}
                  </AppText>
                </View>
              )}
              {online && hasNextPage && position >= products.length - 1 ? (
                <PageFooter
                  more
                  pending={page.isFetchingNextPage}
                  failed={page.isFetchNextPageError}
                  load={() => fetchNextPage()}
                />
              ) : null}
            </>
          )}
        </ScrollView>
        {canBrowse ? (
          <FlatList
            ref={thumbs}
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.strip}
            contentContainerStyle={{ gap: space[8] }}
            data={products}
            keyExtractor={item => item.id}
            extraData={selected.id}
            initialNumToRender={4}
            windowSize={3}
            getItemLayout={(_, index) => ({
              index,
              length: thumbSize,
              offset: thumbStep * index,
            })}
            renderItem={({ item, index }) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`View ${item.name}`}
                accessibilityState={{ selected: index === position }}
                onPress={() => choose(index)}
                style={{
                  width: thumbSize,
                  height: thumbSize,
                  padding:
                    index === position ? space[4] : StyleSheet.hairlineWidth,
                  borderRadius: radius.control,
                  backgroundColor:
                    index === position
                      ? colors.featureProgress
                      : colors.photoBorder,
                }}
              >
                <View
                  style={[
                    styles.clip,
                    {
                      borderRadius: radius.control - space[4],
                      backgroundColor: colors.productControl,
                    },
                  ]}
                >
                  {index === position && itemUnavailable ? null : (
                    <PublicPhoto
                      media={item.image}
                      title={item.name}
                      fill
                      edgeToEdge
                      placeholder={PackageIcon}
                    />
                  )}
                </View>
              </Pressable>
            )}
          />
        ) : null}
      </View>
      <NativeBottomSheet
        visible={showOptions}
        title="Product options"
        onClose={() => setOptions(false)}
      >
        <Button
          label="Refresh products"
          variant="secondary"
          icon={RotateCcwIcon}
          disabled={!online}
          onPress={() => {
            setOptions(false);
            refresh();
          }}
        />
        {report && active && !detail.isError ? (
          <Button
            label="Report product"
            variant="ghost"
            icon={FlagIcon}
            onPress={() => {
              setOptions(false);
              report({
                targetType: 'PRODUCT',
                targetId: active.id,
                title: active.name,
              });
            }}
          />
        ) : null}
      </NativeBottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  split: { justifyContent: 'space-between' },
  center: { alignItems: 'center', justifyContent: 'center' },
  clip: { flex: 1, overflow: 'hidden' },
  strip: { flexGrow: 0, flexShrink: 0 },
  hidden: { display: 'none' },
});
