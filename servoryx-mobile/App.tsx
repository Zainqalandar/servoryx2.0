import React from 'react';
import { AppProviders } from './src/app/AppProviders';
import { AppNavigator } from './src/app/AppNavigator';

function App() {
  return (
    <AppProviders>
      <AppNavigator />
    </AppProviders>
  );
}

export default App;
