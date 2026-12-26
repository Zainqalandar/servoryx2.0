import React from 'react';
import { StyleSheet, View } from 'react-native';
import { StarIcon } from '../../components/icons';
import { useAppTheme } from '../../theme/ThemeProvider';

export const reviewDate = new Intl.DateTimeFormat(undefined, {
  year: 'numeric',
  month: 'short',
  day: 'numeric',
});

export function RatingStars({
  value,
  size,
  accent = false,
}: {
  value: number;
  size: number;
  accent?: boolean;
}) {
  const { colors, space } = useAppTheme();
  const ink = accent ? colors.accent : colors.primary;
  return (
    <View
      accessible
      accessibilityLabel={`${value} out of 5`}
      style={[styles.line, { gap: space[4] }]}
    >
      {[0, 1, 2, 3, 4].map(index => {
        const fill = Math.min(1, Math.max(0, value - index));
        return (
          <View key={index}>
            <StarIcon size={size} color={ink} accessible={false} />
            {fill > 0 ? (
              <View style={[styles.fill, { width: size * fill }]}>
                <StarIcon
                  size={size}
                  color={ink}
                  fill={ink}
                  accessible={false}
                />
              </View>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row' },
  fill: { position: 'absolute', top: 0, left: 0, overflow: 'hidden' },
});
