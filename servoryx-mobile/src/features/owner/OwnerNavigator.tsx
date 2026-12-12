import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  ManagersScreen,
  ManagerInviteScreen,
  ManagerMemberScreen,
  ManagerGrantScreen,
} from '../manager/OwnerAccess';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { AvailabilityScreen, OfferingEditScreen } from './AvailabilityScreens';
import { BranchEditScreen, BranchScreen } from './BranchScreens';
import { CatalogueScreen, ServiceEditScreen } from './CatalogueScreens';
import { CompanyEditScreen } from './CompanyScreens';
import type { OwnerStack } from './navigation';
import {
  VerificationDetailScreen,
  VerificationHistoryScreen,
  VerificationScreen,
} from './VerificationScreens';
import {
  BusinessEditScreen,
  BusinessScreen,
  OwnerHomeScreen,
} from './WorkspaceScreens';

const Stack = createNativeStackNavigator<OwnerStack>();

export function OwnerNavigator() {
  const reduced = useReducedMotion();
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: reduced ? 'none' : 'default',
      }}
    >
      <Stack.Screen name="OwnerHome" component={OwnerHomeScreen} />
      <Stack.Screen name="Managers" component={ManagersScreen} />
      <Stack.Screen name="ManagerInvite" component={ManagerInviteScreen} />
      <Stack.Screen name="ManagerMember" component={ManagerMemberScreen} />
      <Stack.Screen name="ManagerGrant" component={ManagerGrantScreen} />
      <Stack.Screen name="CompanyEdit" component={CompanyEditScreen} />
      <Stack.Screen name="Verification" component={VerificationScreen} />
      <Stack.Screen
        name="VerificationHistory"
        component={VerificationHistoryScreen}
      />
      <Stack.Screen
        name="VerificationDetail"
        component={VerificationDetailScreen}
      />
      <Stack.Screen name="BusinessEdit" component={BusinessEditScreen} />
      <Stack.Screen name="Business" component={BusinessScreen} />
      <Stack.Screen name="BranchEdit" component={BranchEditScreen} />
      <Stack.Screen name="Branch" component={BranchScreen} />
      <Stack.Screen name="Catalogue" component={CatalogueScreen} />
      <Stack.Screen name="ServiceEdit" component={ServiceEditScreen} />
      <Stack.Screen name="Availability" component={AvailabilityScreen} />
      <Stack.Screen name="OfferingEdit" component={OfferingEditScreen} />
    </Stack.Navigator>
  );
}
