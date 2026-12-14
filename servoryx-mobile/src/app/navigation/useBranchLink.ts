import { useCallback, useEffect, useState } from 'react';
import { Linking } from 'react-native';
import { customerBranch } from '../../config/audienceLinks';
import { publicConfig } from '../../config/publicConfig';
import { onSessionEnd } from '../../services/queryClient';
import { notificationNavigation } from '../../features/notifications/navigation';

export function useBranchLink(active: boolean) {
  const [branchId, setBranchId] = useState<string>();
  useEffect(() => {
    if (publicConfig.audience !== 'CUSTOMER' || publicConfig.error) return;
    let subscribed = true;
    let handledEvent = false;
    const sub = Linking.addEventListener('url', ({ url }) => {
      const id = customerBranch(url, publicConfig.linkOrigin);
      if (!id) return;
      handledEvent = true;
      setBranchId(id);
    });
    Linking.getInitialURL()
      .then(url => {
        const id = customerBranch(url, publicConfig.linkOrigin);
        if (id && subscribed && !handledEvent) setBranchId(id);
      })
      .catch(() => undefined);
    const unregister = onSessionEnd(() => setBranchId(undefined));
    return () => {
      subscribed = false;
      sub.remove();
      unregister();
    };
  }, []);
  const open = useCallback(() => {
    if (
      !active ||
      !branchId ||
      !notificationNavigation.isReady() ||
      !notificationNavigation.getRootState()?.routeNames.includes('Session')
    )
      return;
    notificationNavigation.navigate('Session', {
      screen: 'Explore',
      initial: false,
      params: { screen: 'BranchProfile', params: { branchId }, initial: false },
    });
    setBranchId(undefined);
  }, [active, branchId]);
  useEffect(open, [open]);
  return open;
}
