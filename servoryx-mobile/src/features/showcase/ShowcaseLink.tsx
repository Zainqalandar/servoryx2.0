import React from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import { Button } from '../../components/Button';
import type { LucideIcon } from '../../components/icons';
import type { ShowcaseTarget } from './api';

export function ShowcaseLink({
  target,
  label,
  manage = false,
  icon,
}: {
  target: ShowcaseTarget;
  label: string;
  manage?: boolean;
  icon?: LucideIcon;
}) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return (
    <Button
      label={label}
      variant="secondary"
      icon={icon}
      onPress={() =>
        navigation.navigate(
          manage ? 'ManageShowcase' : 'PublicShowcase',
          target,
        )
      }
    />
  );
}
