import React from 'react';
import { renderAsync } from '@testing-library/react-native';
import { AppProviders } from '../../src/app/AppProviders';

export const renderUI = (ui: React.ReactElement) =>
  renderAsync(<AppProviders>{ui}</AppProviders>);
