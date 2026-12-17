import React, { useRef, useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  View,
  type FlatList,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { AppText } from '../../components/AppText';
import { OfflineBanner } from '../../components/States';
import {
  ChevronDownIcon,
  MapPinIcon,
  SearchIcon,
} from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';
import { useSession } from '../../services/session';
import type { BusinessType, DirectoryBranch } from './discoveryApi';
import type { ExploreStack } from './navigation';
import {
  ExploreBranchCard,
  NoBranches,
  PageFooter,
  PublicList,
  RequestState,
  TypeChoices,
} from './parts';
import { distinctBranches, useDirectoryFeed } from './queries';

const exploreHero = require('../../assets/explore-hero.webp');

function ExploreSearch({ open }: { open: () => void }) {
  const { colors, radius, space, sizes, motion } = useAppTheme();
  const [height, setHeight] = useState(0);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Search branches"
      onPress={open}
      onLayout={({ nativeEvent }) => setHeight(nativeEvent.layout.height)}
      style={({ pressed }) => [
        styles.hero,
        {
          backgroundColor: colors.feature,
          borderRadius: radius.card,
          minHeight: space[40] * 2,
          padding: space[16],
          gap: space[8],
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      {height > 0 ? (
        <Image
          source={exploreHero}
          style={[styles.heroImage, { height }]}
          resizeMode="cover"
          accessible={false}
        />
      ) : null}
      <SearchIcon
        color={colors.onFeature}
        size={sizes.icon}
        accessible={false}
      />
      <AppText variant="subtitle" color="onFeature" style={styles.heroTitle}>
        Search branches
      </AppText>
    </Pressable>
  );
}

function shuffleSeed() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

export function ExploreScreen({
  navigation,
}: NativeStackScreenProps<ExploreStack, 'Discovery'>) {
  const { colors, sizes, space, radius } = useAppTheme();
  const [type, setType] = useState<BusinessType>();
  const [seed, setSeed] = useState(shuffleSeed);
  const [refreshing, setRefreshing] = useState(false);
  const list = useRef<FlatList<DirectoryBranch>>(null);
  const feed = useDirectoryFeed(seed, type);
  const items = distinctBranches(feed.items);
  const online = useSession(state => state.online);
  const openSearch = () => navigation.navigate('BranchSearch');
  const header = (
    <View style={{ gap: space[12] }}>
      <View style={[styles.exploreHeader, { gap: space[8] }]}>
        <AppText variant="display" accessibilityRole="header">
          Explore
        </AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Search locations in Pakistan"
          onPress={openSearch}
          style={({ pressed }) => [
            styles.locationPill,
            {
              minHeight: sizes.touch,
              borderColor: colors.border,
              borderRadius: radius.control,
              backgroundColor: pressed ? colors.primarySoft : colors.surface,
              gap: space[4],
              paddingHorizontal: space[8],
              paddingVertical: space[4],
            },
          ]}
        >
          <MapPinIcon
            color={colors.primary}
            size={sizes.smallIcon}
            accessible={false}
          />
          <AppText variant="label" style={styles.locationLabel}>
            Pakistan
          </AppText>
          <ChevronDownIcon
            color={colors.ink}
            size={sizes.smallIcon}
            accessible={false}
          />
        </Pressable>
      </View>
      <TypeChoices
        value={type}
        onChange={next => {
          setRefreshing(false);
          setType(type === next ? undefined : next);
          list.current?.scrollToOffset({ offset: 0, animated: false });
        }}
        showLabel={false}
        segmented
      />
      <ExploreSearch open={openSearch} />
      {!online ? (
        <OfflineBanner message="Reconnect to refresh branch listings." />
      ) : null}
      <AppText variant="section" accessibilityRole="header">
        Available branches
      </AppText>
    </View>
  );
  return (
    <PublicList
      listRef={list}
      header={header}
      items={items}
      identify={branch => branch.id}
      render={({ item }) => (
        <ExploreBranchCard
          branch={item}
          open={() =>
            navigation.push('CompanyProfile', {
              companyId: item.company.id,
              selectedBranchId: item.id,
              fromExplore: true,
            })
          }
        />
      )}
      empty={
        feed.isSuccess ? (
          <NoBranches />
        ) : (
          <RequestState
            pending={feed.isPending && online}
            error={feed.error}
            label="branches"
            retry={() => {
              feed.refetch();
            }}
          />
        )
      }
      refreshing={refreshing && feed.isPending && feed.isFetching}
      onRefresh={
        online
          ? () => {
              setRefreshing(true);
              setSeed(shuffleSeed());
            }
          : undefined
      }
      footer={
        items.length ? (
          <>
            {feed.isError && !feed.isFetchNextPageError ? (
              <RequestState
                pending={false}
                error={feed.error}
                label="branches"
                retry={() => {
                  feed.refetch();
                }}
              />
            ) : null}
            <PageFooter
              more={feed.hasNextPage}
              pending={feed.isFetchingNextPage}
              failed={feed.isFetchNextPageError}
              load={() => {
                feed.fetchNextPage({ cancelRefetch: false });
              }}
            />
          </>
        ) : undefined
      }
    />
  );
}

const styles = StyleSheet.create({
  exploreHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  locationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    maxWidth: '100%',
  },
  locationLabel: { flexShrink: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', overflow: 'hidden' },
  heroImage: {
    position: 'absolute',
    right: 0,
    top: 0,
    width: '42%',
  },
  heroTitle: { maxWidth: '47%' },
});
