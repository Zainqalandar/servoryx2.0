import React from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import { Button } from '../../components/Button';
import type { ShowcaseTarget } from './api';

export function ShowcaseLink({
  target,
  label,
  manage = false,
}: {
  target: ShowcaseTarget;
  label: string;
  manage?: boolean;
}) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return (
    <Button
      label={label}
      variant="secondary"
      onPress={() =>
        navigation.navigate(
          manage ? 'ManageShowcase' : 'PublicShowcase',
          target,
        )
      }
    />
  );
}
