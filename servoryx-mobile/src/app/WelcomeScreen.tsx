import React from 'react';
import { AppText } from '../components/AppText';
import { ExpertiseMark } from '../components/ExpertiseMark';
import { Screen } from '../components/Screen';
import { Card } from '../components/Surfaces';
import { UnavailableState } from '../components/States';
import { copy } from '../content/copy';

export function WelcomeScreen() {
  return (
    <Screen>
      <AppText variant="subtitle" color="primary">
        {copy.brand}
      </AppText>
      <Card feature>
        <AppText variant="label" color="featureMuted">
          {copy.welcome.eyebrow}
        </AppText>
        <AppText variant="display" color="onFeature" accessibilityRole="header">
          {copy.welcome.title}
        </AppText>
        <AppText color="featureMuted">{copy.welcome.body}</AppText>
        <ExpertiseMark />
      </Card>
      <UnavailableState
        title={copy.welcome.waitingTitle}
        message={copy.welcome.waitingBody}
      />
    </Screen>
  );
}
