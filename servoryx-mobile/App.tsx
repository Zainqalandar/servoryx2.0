import React from 'react';
import { AppProviders } from './src/app/AppProviders';
import { AppNavigator } from './src/app/AppNavigator';

function App({
  initialNotificationData,
}: {
  initialNotificationData?: unknown;
}) {
  return (
    <AppProviders>
      <AppNavigator initialNotificationData={initialNotificationData} />
    </AppProviders>
  );
}

export default App;
