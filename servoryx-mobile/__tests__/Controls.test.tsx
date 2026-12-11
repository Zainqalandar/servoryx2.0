import React, { useState } from 'react';
import { BackHandler } from 'react-native';
import { act, screen, userEvent, waitFor } from '@testing-library/react-native';
import { Button } from '../src/components/Button';
import { PasswordField, TextField } from '../src/components/TextField';
import { SelectField } from '../src/components/SelectField';
import { FilterChip } from '../src/components/Surfaces';
import { ErrorState, PermissionChangedState } from '../src/components/States';
import { renderUI } from './support/render';

test('busy and disabled buttons prevent duplicate actions and expose their states', async () => {
  const user = userEvent.setup();
  const onPress = jest.fn();
  await renderUI(
    <>
      <Button label="Save" loading onPress={onPress} />
      <Button label="Remove" disabled onPress={onPress} />
      <Button label="Continue" onPress={onPress} />
    </>,
  );
  expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Save' })).toBeBusy();
  await user.press(screen.getByRole('button', { name: 'Save' }));
  await user.press(screen.getByRole('button', { name: 'Remove' }));
  expect(onPress).not.toHaveBeenCalled();
  await user.press(screen.getByRole('button', { name: 'Continue' }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('labelled input keeps entered text and links a useful field error', async () => {
  function Form() {
    const [value, setValue] = useState('');
    return (
      <TextField
        label="Company name"
        value={value}
        onChangeText={setValue}
        hint="Use your public name."
        error="A longer name is needed."
      />
    );
  }
  const user = userEvent.setup();
  await renderUI(<Form />);
  const field = screen.getByLabelText('Company name');
  await user.type(field, 'Example');
  expect(field).toHaveDisplayValue('Example');
  expect(field).toHaveProp(
    'accessibilityHint',
    'Use your public name. A longer name is needed.',
  );
  expect(screen.getByRole('alert')).toHaveTextContent(
    'Company name: A longer name is needed.',
  );
});

test('password visibility toggles without losing the entered value', async () => {
  const user = userEvent.setup();
  await renderUI(
    <PasswordField
      label="Example password"
      value="demo input"
      onChangeText={jest.fn()}
    />,
  );
  const field = screen.getByLabelText('Example password');
  expect(field).toHaveProp('secureTextEntry', true);
  await user.press(
    screen.getByRole('button', { name: 'Show example password' }),
  );
  expect(field).toHaveProp('secureTextEntry', false);
  expect(field).toHaveDisplayValue('demo input');
  await user.press(
    screen.getByRole('button', { name: 'Hide example password' }),
  );
  expect(field).toHaveProp('secureTextEntry', true);
});

test('choice sheet hides the background, selects once and restores the trigger', async () => {
  const onChange = jest.fn();
  function Field() {
    const [value, setValue] = useState('plumbing');
    return (
      <SelectField
        label="Service"
        value={value}
        options={[
          { value: 'plumbing', label: 'Plumbing' },
          { value: 'electrical', label: 'Electrical' },
        ]}
        onChange={next => {
          onChange(next);
          setValue(next);
        }}
      />
    );
  }
  const user = userEvent.setup();
  await renderUI(<Field />);
  await user.press(screen.getByRole('button', { name: 'Service: Plumbing' }));
  expect(
    screen.queryByRole('button', { name: 'Service: Plumbing' }),
  ).toBeNull();
  expect(screen.getByRole('radio', { name: 'Plumbing' })).toBeChecked();
  await user.press(screen.getByRole('radio', { name: 'Electrical' }));
  await waitFor(() =>
    expect(
      screen.getByRole('button', { name: 'Service: Electrical' }),
    ).toBeOnTheScreen(),
  );
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onChange).toHaveBeenCalledWith('electrical');
});

test('Android back dismisses a sheet before leaving its screen, without choosing', async () => {
  const subscribe = jest.spyOn(BackHandler, 'addEventListener');
  const onChange = jest.fn();
  const user = userEvent.setup();
  try {
    await renderUI(
      <SelectField
        label="Service"
        value="plumbing"
        options={[{ value: 'plumbing', label: 'Plumbing' }]}
        onChange={onChange}
      />,
    );
    await user.press(screen.getByRole('button', { name: 'Service: Plumbing' }));
    const callback = subscribe.mock.calls
      .slice()
      .reverse()
      .find(([event]) => event === 'hardwareBackPress')?.[1];
    expect(callback).toBeDefined();
    await act(async () => {
      expect(callback?.({ type: 'hardwareBackPress', timeStamp: 1 })).toBe(
        true,
      );
    });
    expect(
      screen.getByRole('button', { name: 'Service: Plumbing' }),
    ).toBeOnTheScreen();
    expect(onChange).not.toHaveBeenCalled();
  } finally {
    subscribe.mockRestore();
  }
});

test('filter selection is announced and retry/access actions remain usable', async () => {
  const user = userEvent.setup();
  const retry = jest.fn();
  const refresh = jest.fn();
  function Chip() {
    const [selected, setSelected] = useState(false);
    return (
      <FilterChip
        label="Plumbing"
        selected={selected}
        onPress={() => setSelected(value => !value)}
      />
    );
  }
  await renderUI(
    <>
      <Chip />
      <ErrorState
        title="Load failed"
        message="Entered data is safe."
        onRetry={retry}
      />
      <PermissionChangedState
        title="Access changed"
        message="Refresh before continuing."
        onRefresh={refresh}
      />
    </>,
  );
  await user.press(screen.getByRole('checkbox', { name: 'Plumbing' }));
  expect(screen.getByRole('checkbox', { name: 'Plumbing' })).toBeChecked();
  await user.press(screen.getByRole('button', { name: 'Try again' }));
  await user.press(screen.getByRole('button', { name: 'Refresh access' }));
  expect(retry).toHaveBeenCalledTimes(1);
  expect(refresh).toHaveBeenCalledTimes(1);
});
