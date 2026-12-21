import {
  AdminOverview,
  VerificationQueue,
} from '../../features/admin/AdminQueues';
import { ReportQueue } from '../../features/admin/ReportScreens';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getFocusedRouteNameFromRoute } from '@react-navigation/native';
import {
  CompassIcon,
  MessagesIcon,
  UserRoundIcon,
  LayoutDashboardIcon,
  LayoutGridIcon,
  ShieldCheckIcon,
  FlagIcon,
  EllipsisIcon,
  BriefcaseBusinessIcon,
  HouseIcon,
  LayersIcon,
  type LucideIcon,
} from '../../components/icons';
import {
  MessageBadge,
  useMessageUpdates,
} from '../../features/inquiries/MessageBadge';
import { copy } from '../../content/copy';
import { AppText } from '../../components/AppText';
import { AppHeader } from '../../components/Surfaces';
import { Screen } from '../../components/Screen';
import { UnavailableState } from '../../components/States';
import { ManagerAccessProvider } from '../../features/manager/ManagerAccessProvider';
import {
  ManagerOverview,
  ManagerWorkspace,
} from '../../features/manager/ManagerWorkspace';
import { OwnerNavigator } from '../../features/owner/OwnerNavigator';
import { OwnerOverview } from '../../features/owner/CompanyScreens';
import { ExploreNavigator } from '../../features/discovery/ExploreNavigator';
import {
  CustomerInbox,
  ManagerInbox,
  OwnerInbox,
} from '../../features/inquiries/InboxNavigator';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { CompanyRole, CompanyTabs, CustomerTabs } from './types';

const Customer = createBottomTabNavigator<CustomerTabs>();
const Company = createBottomTabNavigator<CompanyTabs>();
const icons: Record<string, LucideIcon> = {
  Explore: CompassIcon,
  Messages: MessagesIcon,
  Account: UserRoundIcon,
  Overview: LayoutDashboardIcon,
  Workspace: LayoutGridIcon,
  Assigned: LayoutGridIcon,
  Verification: ShieldCheckIcon,
  Reports: FlagIcon,
  More: EllipsisIcon,
};
const companyTabIcons: Partial<Record<string, LucideIcon>> = {
  Overview: HouseIcon,
  Workspace: LayersIcon,
  Assigned: BriefcaseBusinessIcon,
};

function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const { colors, space, sizes, motion, radius } = useAppTheme();
  const insets = useSafeAreaInsets();
  const company =
    state.routeNames.includes('Workspace') ||
    state.routeNames.includes('Assigned');
  const unread = useMessageUpdates();
  const activeTab = state.routes[state.index];
  const active = getFocusedRouteNameFromRoute(activeTab);
  const stack = activeTab.state;
  const detailsParams =
    stack?.routes[stack.index ?? stack.routes.length - 1]?.params;
  const cityServiceDetails =
    active === 'ServiceDetail' &&
    detailsParams &&
    'fromCityExplore' in detailsParams &&
    detailsParams.fromCityExplore === true;
  if (
    active === 'Conversation' ||
    active === 'InquiryConversation' ||
    active === 'BranchSearch' ||
    active === 'BranchServiceViewer' ||
    active === 'ExploreLocation' ||
    active === 'CityBranches' ||
    cityServiceDetails ||
    active === 'NewInquiry'
  )
    return null;
  return (
    <View
      style={[
        styles.tabs,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          paddingTop: space[4],
          paddingBottom: Math.max(insets.bottom, space[8]),
          paddingLeft: insets.left + space[4],
          paddingRight: insets.right + space[4],
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const selected = state.index === index;
        const showPillSelection =
          selected &&
          (company ||
            ((route.name === 'Account' || route.name === 'Explore') &&
              state.routeNames.includes('Explore')));
        const options = descriptors[route.key].options;
        const label = options.title ?? route.name;
        const Icon =
          (company ? companyTabIcons[route.name] : undefined) ??
          icons[route.name];
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected }}
            onPress={() => {
              const event = navigation.emit({
                type: 'tabPress',
                target: route.key,
                canPreventDefault: true,
              });
              if (!selected && !event.defaultPrevented)
                navigation.navigate(route.name, route.params);
            }}
            onLongPress={() =>
              navigation.emit({ type: 'tabLongPress', target: route.key })
            }
            style={({ pressed }) => [
              styles.tab,
              {
                minHeight: sizes.touch,
                paddingHorizontal: space[4],
                paddingVertical: space[8],
                gap: space[4],
                opacity: pressed ? motion.pressedOpacity : 1,
              },
            ]}
          >
            {showPillSelection && route.name !== 'Explore' ? (
              <View
                pointerEvents="none"
                style={[
                  StyleSheet.absoluteFill,
                  {
                    top: space[4],
                    bottom: space[4],
                    left: company ? space[4] : space[12],
                    right: company ? space[4] : space[12],
                    borderRadius: radius.card,
                    backgroundColor: colors.primarySoft,
                  },
                ]}
              />
            ) : null}
            {Icon ? (
              <View
                style={[
                  styles.tabIndicator,
                  {
                    width: sizes.brandMark,
                    height: sizes.tabIndicatorHeight,
                    borderRadius: radius.pill,
                    backgroundColor:
                      selected && !showPillSelection
                        ? colors.primarySoft
                        : colors.transparent,
                  },
                ]}
              >
                <Icon
                  size={sizes.smallIcon}
                  color={selected ? colors.primary : colors.muted}
                  accessible={false}
                />
                {route.name === 'Messages' ? (
                  <MessageBadge total={unread} />
                ) : null}
              </View>
            ) : null}
            <AppText
              variant="label"
              color={selected ? 'primary' : 'muted'}
              style={styles.label}
            >
              {label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

function ShellScreen({
  route,
  authenticated = false,
  role,
}: {
  route: { name: keyof typeof copy.shells };
  authenticated?: boolean;
  role?: CompanyRole;
}) {
  const { colors, radius, space, sizes } = useAppTheme();
  const Icon = icons[route.name];
  const text =
    role && route.name === 'Overview'
      ? copy.companyOverview[role]
      : copy.shells[route.name];
  return (
    <Screen topInset={authenticated} bottomInset={false}>
      <View style={{ gap: space[12] }}>
        <View style={[styles.sectionMarker, { gap: space[12] }]}>
          <View
            style={[
              styles.tabIndicator,
              {
                width: space[40],
                height: space[40],
                borderRadius: radius.control,
                backgroundColor: colors.primarySoft,
              },
            ]}
          >
            <Icon
              size={sizes.smallIcon}
              color={colors.primary}
              accessible={false}
            />
          </View>
          <AppText variant="label" color="primary">
            {route.name}
          </AppText>
        </View>
        <AppHeader title={text.title} />
        <AppText color="muted">{text.body}</AppText>
      </View>
      <UnavailableState
        title={
          authenticated ? 'Section unavailable' : copy.shellUnavailable.title
        }
        message={
          authenticated
            ? 'Your profile and preferences are available in your account tab.'
            : copy.shellUnavailable.body
        }
      />
    </Screen>
  );
}

// React Navigation calls this render callback directly; hooks belong to TabBar.
const renderTabBar = (props: BottomTabBarProps) => <TabBar {...props} />;

export function CustomerNavigator({
  profile: Profile,
}: { profile?: React.ComponentType } = {}) {
  return (
    <Customer.Navigator
      tabBar={renderTabBar}
      screenOptions={{ headerShown: false }}
    >
      <Customer.Screen
        name="Explore"
        component={Profile ? ExploreNavigator : ShellScreen}
      />
      <Customer.Screen
        name="Messages"
        component={Profile ? CustomerInbox : ShellScreen}
      />
      <Customer.Screen name="Account" component={Profile ?? ShellScreen} />
    </Customer.Navigator>
  );
}

type CompanyProps = { role: CompanyRole; profile?: React.ComponentType };
export function CompanyNavigator(props: CompanyProps) {
  if (props.role === 'MANAGER' && props.profile)
    return (
      <ManagerAccessProvider>
        <CompanyShell {...props} />
      </ManagerAccessProvider>
    );
  return <CompanyShell {...props} />;
}
function CompanyShell({ role, profile: Profile }: CompanyProps) {
  return (
    <Company.Navigator
      key={role}
      initialRouteName={Profile ? 'Overview' : undefined}
      tabBar={renderTabBar}
      screenOptions={{ headerShown: false }}
    >
      {role === 'OWNER' && Profile ? (
        <Company.Screen name="Overview" component={OwnerOverview} />
      ) : role === 'MANAGER' && Profile ? (
        <Company.Screen name="Overview" component={ManagerOverview} />
      ) : role === 'ADMIN' && Profile ? (
        <Company.Screen name="Overview" component={AdminOverview} />
      ) : (
        <Company.Screen name="Overview">
          {props => (
            <ShellScreen {...props} role={role} authenticated={!!Profile} />
          )}
        </Company.Screen>
      )}
      {role === 'OWNER' ? (
        <Company.Screen
          name="Workspace"
          component={Profile ? OwnerNavigator : ShellScreen}
        />
      ) : role === 'MANAGER' ? (
        <Company.Screen
          name="Assigned"
          component={Profile ? ManagerWorkspace : ShellScreen}
        />
      ) : (
        <Company.Screen
          name="Verification"
          component={Profile ? VerificationQueue : ShellScreen}
        />
      )}
      {role === 'ADMIN' ? (
        <Company.Screen
          name="Reports"
          component={Profile ? ReportQueue : ShellScreen}
        />
      ) : (
        <Company.Screen
          name="Messages"
          component={
            Profile
              ? role === 'MANAGER'
                ? ManagerInbox
                : OwnerInbox
              : ShellScreen
          }
        />
      )}
      {role === 'ADMIN' ? (
        <Company.Screen name="More" component={Profile ?? ShellScreen} />
      ) : (
        <Company.Screen name="Account" component={Profile ?? ShellScreen} />
      )}
    </Company.Navigator>
  );
}
const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', alignItems: 'stretch', borderTopWidth: 1 },
  tab: { flex: 1, alignItems: 'center' },
  tabIndicator: { alignItems: 'center', justifyContent: 'center' },
  sectionMarker: { flexDirection: 'row', alignItems: 'center' },
  label: { textAlign: 'center' },
});
