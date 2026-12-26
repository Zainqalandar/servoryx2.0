import React from 'react';
import { View, useWindowDimensions } from 'react-native';
import { WrenchIcon } from '../../components/icons';
import { AppText } from '../../components/AppText';
import { useAppTheme } from '../../theme/ThemeProvider';
import type { Money, Offering } from './contracts';
import { IconTile, ListRow, ui } from './BranchUI';
import { priceLabel } from './shared';

export function ServiceRow({
  name,
  base,
  offering,
  active,
  open,
  first,
  last,
}: {
  name: string;
  base: Money;
  offering?: Offering | null;
  active: boolean;
  open?: () => void;
  first: boolean;
  last: boolean;
}) {
  const { space } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const configured = offering !== undefined;
  const price = offering ? offering.effectivePrice : base;
  const status = !active
    ? 'Inactive service'
    : !configured
    ? 'Catalogue base'
    : !offering
    ? 'Unconfigured'
    : offering.available
    ? 'Available'
    : offering.enabled
    ? 'Unavailable'
    : 'Disabled';
  const source =
    offering === null
      ? 'Catalogue base'
      : offering?.priceSource === 'OVERRIDE'
      ? 'Branch price'
      : offering?.priceSource === 'BASE'
      ? 'Base price'
      : '';
  const tone = offering?.available
    ? 'success'
    : !active || offering?.enabled
    ? 'warningInk'
    : 'muted';
  const amount = price ? priceLabel(price) : '';
  const stack = width / fontScale < 370 || amount.length > 14;
  return (
    <ListRow
      first={first}
      last={last}
      onPress={open}
      label={
        open
          ? 'Price and availability for ' + name
          : [name, status, amount, source].filter(Boolean).join(', ')
      }
      hint={
        open ? [status, amount, source].filter(Boolean).join(', ') : undefined
      }
    >
      <IconTile
        icon={WrenchIcon}
        tone={offering?.available ? 'plumbing' : 'primary'}
      />
      <View style={[ui.flex, !stack && ui.line, { gap: space[8] }]}>
        <View style={[!stack && ui.flex, { gap: space[4] }]}>
          <AppText style={ui.bold}>{name}</AppText>
          <AppText variant="label" color={tone}>
            {configured ? '● ' : ''}
            {status}
          </AppText>
        </View>
        {price ? (
          <View style={[stack ? ui.start : ui.end, { gap: space[4] }]}>
            <AppText variant="meta" style={ui.bold}>
              {amount}
            </AppText>
            {source ? (
              <AppText variant="meta" color="muted">
                {source}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </View>
    </ListRow>
  );
}
