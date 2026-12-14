import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { ExploreStack } from '../discovery/navigation';
import { Conversation } from './Conversation';
import { inquiryKeys, useInquiryAccount } from './queries';

export function ExploreConversation({
  route,
  navigation,
}: NativeStackScreenProps<ExploreStack, 'InquiryConversation'>) {
  const account = useInquiryAccount();
  return (
    <Conversation
      id={route.params.inquiryId}
      back={navigation.goBack}
      access={{ key: inquiryKeys(account, 'CUSTOMER'), role: 'CUSTOMER' }}
    />
  );
}
