import React from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { InquiryBranches, InquiryServices } from '../inquiries/InquiryChooser';
import { NewInquiryScreen } from '../inquiries/NewInquiryScreen';
import { ExploreConversation } from '../inquiries/ExploreConversation';
import { CityBranchesScreen, ExploreScreen } from './SearchScreens';
import { ExploreLocationScreen } from './ExploreLocationScreen';
import { BranchSearchScreen } from './BranchSearchScreen';
import { BranchServiceViewer } from './BranchServiceViewer';
import {
  BranchProfileScreen,
  BusinessProfileScreen,
  CompanyProfileScreen,
  ServiceDetailScreen,
} from './ProfileScreens';
import type { ExploreStack } from './navigation';

const Stack = createNativeStackNavigator<ExploreStack>();

export function ExploreNavigator() {
  const reduced = useReducedMotion();
  return (
    <Stack.Navigator
      screenOptions={{
        headerShown: false,
        animation: reduced ? 'none' : 'default',
      }}
    >
      <Stack.Screen name="Discovery" component={ExploreScreen} />
      <Stack.Screen name="BranchSearch" component={BranchSearchScreen} />
      <Stack.Screen name="ExploreLocation" component={ExploreLocationScreen} />
      <Stack.Screen name="CityBranches" component={CityBranchesScreen} />
      <Stack.Screen name="CompanyProfile" component={CompanyProfileScreen} />
      <Stack.Screen name="BusinessProfile" component={BusinessProfileScreen} />
      <Stack.Screen name="BranchProfile" component={BranchProfileScreen} />
      <Stack.Screen name="BranchServiceViewer" component={BranchServiceViewer} />
      <Stack.Screen name="ServiceDetail" component={ServiceDetailScreen} />
      <Stack.Screen name="InquiryBranches" component={InquiryBranches} />
      <Stack.Screen name="InquiryServices" component={InquiryServices} />
      <Stack.Screen name="NewInquiry" component={NewInquiryScreen} />
      <Stack.Screen
        name="InquiryConversation"
        component={ExploreConversation}
      />
    </Stack.Navigator>
  );
}
