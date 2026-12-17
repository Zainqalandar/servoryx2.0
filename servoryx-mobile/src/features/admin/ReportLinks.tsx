import React from 'react';
import { Alert } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { AppStack } from '../../app/navigation/types';
import { Button, IconButton } from '../../components/Button';
import { FlagIcon } from '../../components/icons';
import { useSession } from '../../services/session';
import type { ReportTarget } from './api';
import { kindLabel } from './shared';

export function ReportLink({
  target,
  label,
}: {
  target: ReportTarget;
  label?: string;
}) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const session = useSession(state => state.session);
  if (session.state !== 'active' || session.role === 'ADMIN') return null;
  return (
    <Button
      label={label ?? 'Report ' + kindLabel[target.targetType].toLowerCase()}
      variant="ghost"
      icon={FlagIcon}
      onPress={() => navigation.navigate('SubmitReport', target)}
    />
  );
}

export function YourReportsLink() {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  const session = useSession(state => state.session);
  if (session.state !== 'active' || session.role === 'ADMIN') return null;
  return (
    <Button
      label="Your reports"
      variant="secondary"
      onPress={() => navigation.navigate('YourReports')}
    />
  );
}

export function MessageReportLink({
  messageId,
  senderId,
  inquiryId,
  contextLabel,
}: {
  messageId: string;
  senderId: string;
  inquiryId: string;
  contextLabel?: string;
}) {
  const navigation = useNavigation<NavigationProp<AppStack>>();
  return (
    <IconButton
      label="Report options"
      icon={FlagIcon}
      onPress={() => {
        Alert.alert(
          'Report conversation content',
          'Choose the subject of this report.',
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Report sender',
              onPress: () =>
                navigation.navigate('SubmitReport', {
                  targetType: 'ACCOUNT',
                  targetId: senderId,
                  contextId: inquiryId,
                  contextLabel,
                  title: 'Report this sender',
                }),
            },
            {
              text: 'Report message',
              onPress: () =>
                navigation.navigate('SubmitReport', {
                  targetType: 'MESSAGE',
                  targetId: messageId,
                  contextLabel,
                  title: 'Report this message',
                }),
            },
          ],
        );
      }}
    />
  );
}
