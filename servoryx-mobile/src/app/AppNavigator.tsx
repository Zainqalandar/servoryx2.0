import { useBranchLink } from './navigation/useBranchLink';
import { AdminVerificationDetail } from '../features/admin/AdminQueues';
import { AdminReportDetail, ReportFormScreen, YourReports } from '../features/admin/ReportScreens';
import { AdminCategory, AdminRecordDetail, AdminRecordHistory, AdminRecords } from '../features/admin/RecordScreens';
import { AnalyticsScreen } from '../features/analytics/AnalyticsScreen';
import React, { useCallback, useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useAppTheme } from '../theme/ThemeProvider';
import { useReducedMotion } from '../theme/useReducedMotion';
import { AuthScreen } from '../features/auth/AuthScreen';
import { AuthBrand } from '../features/auth/AuthBrand';
import { EditProfileScreen, AdminMore } from '../features/auth/ProfileScreen';
import { CompanyAccount, CompanyVerificationDocuments } from '../features/auth/CompanyAccount';
import { CustomerAccount } from '../features/auth/CustomerAccount';
import {
  CustomerChangePassword,
  CustomerChangePhoto,
} from '../features/auth/CustomerAccountSettings';
import {
  CustomerNavigator,
  CompanyNavigator,
} from './navigation/ShellNavigators';
import {
  accountKey,
  currentAccount,
  restoreSession,
  signOut,
  useSession,
} from '../services/session';
import { Screen } from '../components/Screen';
import { Button } from '../components/Button';
import { Card } from '../components/Surfaces';
import {
  ErrorState,
  LoadingState,
  OfflineBanner,
  UnavailableState,
} from '../components/States';
import { publicConfig } from '../config/publicConfig';
import { authMessage } from '../features/auth/messages';
import { ApiError } from '../services/http';
import type { AppStack } from './navigation/types';
import { InviteGate, useInviteLink } from '../features/manager/InviteGate';
import {
  NotificationDetail,
  NotificationsScreen,
} from '../features/notifications/NotificationsScreen';
import { notificationNavigation } from '../features/notifications/navigation';
import {
  listenForPush,
  maintainPush,
  releasePushToken,
} from '../features/notifications/push';
import { onSessionEnd, queryClient } from '../services/queryClient';
import { InquiryReviewScreen } from '../features/reviews/InquiryReviewScreen';
import {
  CompanyFeedbackScreen,
  PublicReviewsScreen,
} from '../features/reviews/FeedbackScreen';

import { ShowcaseEditor } from '../features/showcase/ShowcaseEditor';
import { ManageShowcaseScreen } from '../features/showcase/ShowcaseScreens';
import { PublicShowcaseScreen } from '../features/showcase/ProductGallery';

const Stack = createNativeStackNavigator<AppStack>();

export function AppNavigator({
  initialNotificationData,
}: {
  initialNotificationData?: unknown;
}) {
  const { colors, mode, space } = useAppTheme();
  const reduced = useReducedMotion();
  const { session, online } = useSession();
  const invitation = useInviteLink();
  const openBranchLink = useBranchLink(session.state === 'active' && session.role === 'CUSTOMER');
  const accountId = session.state === 'active' ? session.accountId : '';
  const [pushId, setPushId] = useState<string>();
  useEffect(
    () =>
      listenForPush(
        setPushId,
        () => {
          queryClient.invalidateQueries({ queryKey: ['notifications'] });
        },
        initialNotificationData,
      ),
    [initialNotificationData],
  );
  useEffect(
    () =>
      onSessionEnd(() => {
        if (useSession.getState().session.state === 'active') {
          setPushId(undefined);
          releasePushToken();
        }
      }),
    [accountId],
  );
  useEffect(() => {
    if (!accountId || !online) return;
    const controller = new AbortController();
    const stop = maintainPush(controller.signal);
    return () => {
      controller.abort();
      stop();
    };
  }, [accountId, online]);
  const openPush = useCallback(() => {
    if (!accountId || !pushId || invitation.token) return;
    if (
      !notificationNavigation.isReady() ||
      !notificationNavigation
        .getRootState()
        ?.routeNames.includes('Notifications')
    )
      return;
    notificationNavigation.navigate('Notifications', {
      notificationId: pushId,
    });
    setPushId(undefined);
  }, [accountId, pushId, invitation.token]);
  useEffect(openPush, [openPush]);
  useQuery({
    queryKey: accountKey(accountId),
    enabled: !!accountId,
    queryFn: ({ signal }) => currentAccount(signal),
  });
  const theme = {
    ...DefaultTheme,
    dark: mode === 'dark',
    colors: {
      ...DefaultTheme.colors,
      background: colors.canvas,
      card: colors.surface,
      text: colors.ink,
      primary: colors.primary,
      border: colors.border,
      notification: colors.danger,
    },
  };
  if (publicConfig.error)
    return (
      <Screen>
        <UnavailableState
          title="App setup required"
          message={publicConfig.error}
        />
      </Screen>
    );
  if (session.state === 'restoring' || session.state === 'signingOut')
    return (
      <Screen>
        <AuthBrand company={publicConfig.audience === 'COMPANY'} />
        <Card style={{ padding: space[0] }}>
          <LoadingState
            label={
              session.state === 'restoring'
                ? 'Restoring your session'
                : 'Signing out'
            }
          />
        </Card>
      </Screen>
    );
  if (session.state === 'restoreError' || session.state === 'clearError') {
    const clearing = session.state === 'clearError';
    return (
      <Screen>
        <AuthBrand company={publicConfig.audience === 'COMPANY'} />
        {!online ? <OfflineBanner /> : null}
        <ErrorState
          title={
            clearing
              ? 'Could not clear secure storage'
              : 'Could not restore your session'
          }
          message={
            clearing
              ? 'Unlock your device and retry sign out.'
              : authMessage(new ApiError(session.code))
          }
          onRetry={() => {
            clearing ? signOut() : restoreSession();
          }}
        />
        {!clearing ? (
          <Button
            label="Sign out"
            variant="secondary"
            onPress={() => {
              signOut();
            }}
          />
        ) : null}
      </Screen>
    );
  }
  if (invitation.token)
    return (
      <InviteGate
        key={invitation.sequence}
        token={invitation.token}
        close={invitation.clear}
      />
    );
  return (
    <NavigationContainer
      theme={theme}
      ref={notificationNavigation}
      onReady={() => { openBranchLink(); openPush(); }}
    >
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: reduced ? 'none' : 'default',
        }}
      >
        {session.state === 'active' ? (
          <Stack.Group navigationKey={session.accountId + session.role}>
            <Stack.Screen
              name="Session"
              navigationKey={session.accountId + session.role}
            >
              {() =>
                session.role === 'CUSTOMER' ? (
                  <CustomerNavigator profile={CustomerAccount} />
                ) : (
                  <CompanyNavigator
                    role={session.role}
                    profile={session.role === 'ADMIN' ? AdminMore : CompanyAccount}
                  />
                )
              }
            </Stack.Screen>
            <Stack.Screen
              name="Notifications"
              component={NotificationsScreen}
            />
            <Stack.Screen
              name="NotificationDetail"
              component={NotificationDetail}
            />
            {session.role === 'CUSTOMER' ? (
              <>
                <Stack.Screen name="CustomerEditProfile" component={EditProfileScreen} />
                <Stack.Screen name="CustomerChangePhoto" component={CustomerChangePhoto} />
                <Stack.Screen name="CustomerChangePassword" component={CustomerChangePassword} />
                <Stack.Screen
                  name="InquiryReview"
                  component={InquiryReviewScreen}
                />
                <Stack.Screen
                  name="PublicReviews"
                  component={PublicReviewsScreen}
                />
                <Stack.Screen
                  name="PublicShowcase"
                  component={PublicShowcaseScreen}
                />
              </>
            ) : null}
            {session.role !== 'CUSTOMER' ? (
              <Stack.Screen name="CompanyEditProfile" component={EditProfileScreen} />
            ) : null}
            {session.role === 'OWNER' || session.role === 'MANAGER' ? (
              <>
                {session.role === 'OWNER' ? (
                  <Stack.Screen name="CompanyVerificationDocuments" component={CompanyVerificationDocuments} />
                ) : null}
                <Stack.Screen
                  name="CompanyFeedback"
                  component={CompanyFeedbackScreen}
                />
                <Stack.Screen
                  name="ManageShowcase"
                  component={ManageShowcaseScreen}
                />
                <Stack.Screen name="EditShowcase" component={ShowcaseEditor} />
                <Stack.Screen name="Analytics" component={AnalyticsScreen} />
              </>
            ) : null}
            {session.role === 'ADMIN' ? (
              <>
                <Stack.Screen name="AdminVerificationDetail" component={AdminVerificationDetail} />
                <Stack.Screen name="AdminReportDetail" component={AdminReportDetail} />
                <Stack.Screen name="AdminRecords" component={AdminRecords} />
                <Stack.Screen name="AdminRecordDetail" component={AdminRecordDetail} />
                <Stack.Screen name="AdminRecordHistory" component={AdminRecordHistory} />
                <Stack.Screen name="AdminCategory" component={AdminCategory} />
              </>
            ) : (
              <>
                <Stack.Screen name="SubmitReport" component={ReportFormScreen} />
                <Stack.Screen name="YourReports" component={YourReports} />
              </>
            )}
          </Stack.Group>
        ) : (
          <>
            <Stack.Screen name="SignIn" component={AuthScreen} />
            <Stack.Screen name="SignUp" component={AuthScreen} />
            {__DEV__ ? (
              <Stack.Screen
                name="Development"
                getComponent={() =>
                  require('../development/DevelopmentNavigator')
                    .DevelopmentNavigator
                }
              />
            ) : null}
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
