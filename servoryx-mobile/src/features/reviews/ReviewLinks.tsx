import React from 'react';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import { Button } from '../../components/Button';
import { StarIcon } from '../../components/icons';
import type { ReviewTarget } from './reviewApi';

export function WriteReviewLink({
  inquiryId,
  compact = false,
  onOpen,
}: {
  inquiryId: string;
  compact?: boolean;
  onOpen?: () => void;
}) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return (
    <Button
      label="Review this inquiry"
      icon={StarIcon}
      compact={compact}
      variant="ghost"
      onPress={() => {
        onOpen?.();
        navigation.navigate('InquiryReview', { inquiryId });
      }}
    />
  );
}

export function FeedbackLink({
  target,
  label = 'View feedback',
}: {
  target: ReviewTarget;
  label?: string;
}) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return (
    <Button
      label={label}
      variant="secondary"
      onPress={() => navigation.navigate('CompanyFeedback', target)}
    />
  );
}
