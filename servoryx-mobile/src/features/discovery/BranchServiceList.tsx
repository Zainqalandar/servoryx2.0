import React, { useEffect, useState } from 'react';
import {
  FlatList,
  Keyboard,
  Pressable,
  StyleSheet,
  useWindowDimensions,
  View,
} from 'react-native';
import { AppText } from '../../components/AppText';
import { Button, IconButton } from '../../components/Button';
import {
  CheckIcon,
  ChevronRightIcon,
  WrenchIcon,
  XIcon,
} from '../../components/icons';
import { EmptyState, OfflineBanner } from '../../components/States';
import { SearchField } from '../../components/TextField';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { servicePrice } from './BranchServiceParts';
import type { PublicService } from './discoveryApi';
import type { ExploreStack } from './navigation';
import { PageFooter, PublicPhoto, RequestState } from './parts';
import { useBranchServices } from './useBranchServices';

function CatalogueCard({
  service,
  selected,
  open,
}: {
  service: PublicService;
  selected: boolean;
  open: () => void;
}) {
  const { colors, radius, motion, space, sizes } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const stack = width / fontScale < 305;
  const Icon = selected ? CheckIcon : ChevronRightIcon;
  const price = servicePrice(service.effectivePrice);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={'View service ' + service.name}
      accessibilityState={{ selected }}
      accessibilityHint={service.description + ' ' + price}
      onPress={open}
      style={({ pressed }) => [
        styles.card,
        !stack && styles.row,
        {
          marginBottom: space[8],
          padding: space[8],
          gap: space[12],
          borderRadius: radius.card,
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primarySoft : colors.surface,
          opacity: pressed ? motion.pressedOpacity : 1,
        },
      ]}
    >
      <PublicPhoto
        media={service.image}
        title={service.name + ' photo'}
        placeholder={WrenchIcon}
        thumbnail={!stack}
        thumbnailSize={Math.min(sizes.avatar + space[24], width * 0.24)}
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
        <Icon
          color={selected ? colors.primary : colors.muted}
          size={sizes.smallIcon}
          accessible={false}
        />
      </View>
    </Pressable>
  );
}

export function BranchServiceList({
  scope,
  activeId,
  select,
}: {
  scope: ExploreStack['BranchServiceViewer'];
  activeId: string;
  select: (service: PublicService) => void;
}) {
  const { space } = useAppTheme();
  const online = useSession(state => state.online);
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
  const { branch, page, services, error, retry } = useBranchServices(
    scope,
    search,
    !typing,
  );
  return (
    <View style={[styles.fill, { gap: space[12] }]}>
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
      {!online ? <OfflineBanner /> : null}
      <FlatList
        key={search}
        style={styles.fill}
        data={services}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        keyExtractor={item => item.branchServiceId}
        ListHeaderComponent={
          branch && !typing && page.isSuccess ? (
            <View
              style={[styles.row, { gap: space[8], paddingBottom: space[12] }]}
            >
              <AppText variant="meta" style={styles.fill} numberOfLines={2}>
                {branch.name}
              </AppText>
              <AppText
                variant="meta"
                color="muted"
                accessibilityLiveRegion="polite"
              >
                {services.length}
                {services.length === 1 ? ' service' : ' services'}
                {page.hasNextPage ? ' shown' : ''}
              </AppText>
            </View>
          ) : undefined
        }
        renderItem={({ item }) => (
          <CatalogueCard
            service={item}
            selected={item.branchServiceId === activeId}
            open={() => {
              Keyboard.dismiss();
              select(item);
            }}
          />
        )}
        ListFooterComponent={
          <View style={{ gap: space[12], paddingBottom: space[12] }}>
            <RequestState
              label={typing ? 'search results' : 'available services'}
              pending={online && (typing || page.isPending)}
              error={error}
              retry={retry}
            />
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
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  row: { flexDirection: 'row', alignItems: 'center' },
  bold: { fontWeight: '700' },
  card: { borderWidth: 1 },
  cardTitle: { fontWeight: '700', lineHeight: 20 },
});
