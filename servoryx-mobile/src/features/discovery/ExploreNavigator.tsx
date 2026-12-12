import React, { useState } from 'react';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { useReducedMotion } from '../../theme/useReducedMotion';
import { ExploreScreen, FiltersScreen, ResultsScreen } from './SearchScreens';
import {
  BranchProfileScreen,
  BusinessProfileScreen,
  CompanyProfileScreen,
  ServiceDetailScreen,
} from './ProfileScreens';
import {
  FiltersContext,
  initialFilters,
  type ExploreStack,
} from './navigation';

const Stack = createNativeStackNavigator<ExploreStack>();

export function ExploreNavigator() {
  const [filters, selectFilters] = useState(initialFilters);
  const reduced = useReducedMotion();
  return (
    <FiltersContext.Provider value={{ filters, selectFilters }}>
      <Stack.Navigator
        screenOptions={{
          headerShown: false,
          animation: reduced ? 'none' : 'default',
        }}
      >
        <Stack.Screen name="Discovery" component={ExploreScreen} />
        <Stack.Screen name="Filters" component={FiltersScreen} />
        <Stack.Screen name="Results" component={ResultsScreen} />
        <Stack.Screen name="CompanyProfile" component={CompanyProfileScreen} />
        <Stack.Screen
          name="BusinessProfile"
          component={BusinessProfileScreen}
        />
        <Stack.Screen name="BranchProfile" component={BranchProfileScreen} />
        <Stack.Screen name="ServiceDetail" component={ServiceDetailScreen} />
      </Stack.Navigator>
    </FiltersContext.Provider>
  );
}
