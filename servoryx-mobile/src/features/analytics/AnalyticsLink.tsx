import React from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import { Button } from '../../components/Button';
import type { AnalyticsTarget } from './api';

export function AnalyticsLink({
  target,
  label = 'View analytics',
}: {
  target: AnalyticsTarget;
  label?: string;
}) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return (
    <Button
      label={label}
      variant="secondary"
      onPress={() => navigation.navigate('Analytics', target)}
    />
  );
}
