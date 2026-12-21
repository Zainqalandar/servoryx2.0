import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  DropletIcon,
  MapPinIcon,
  MessagesIcon,
  ZapIcon,
} from '../../components/icons';
import { Card, Divider, SectionHeader } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ReportLink } from '../admin/ReportLinks';
import type { PublicCompany } from './discoveryApi';
import { PublicContact, typeLabels } from './parts';

export function CompanyAboutTab({
  company,
  counts,
  openBusiness,
  contact,
}: {
  company: PublicCompany;
  counts?: { electrical: number; plumbing: number };
  openBusiness: (businessId: string) => void;
  contact: () => void;
}) {
  const { colors, radius, sizes, space } = useAppTheme();
  return (
    <View style={{ gap: space[12] }}>
      <SectionHeader title="About this company" />
      <Card style={{ backgroundColor: colors.primarySoft, padding: space[12] }}>
        <AppText variant="meta">{company.description}</AppText>
      </Card>
      {company.businesses.length ? (
        <>
          <SectionHeader title="Businesses" />
          <Card style={styles.businessCard}>
            {company.businesses.map((item, index) => {
              const plumbing = item.type === 'PLUMBING';
              const label = typeLabels[item.type];
              const Icon = plumbing ? DropletIcon : ZapIcon;
              const count = plumbing ? counts?.plumbing : counts?.electrical;
              return (
                <React.Fragment key={item.id}>
                  {index ? <Divider /> : null}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={`${item.name} · ${label}`}
                    accessibilityHint={
                      count === undefined
                        ? undefined
                        : `${count} ${count === 1 ? 'branch' : 'branches'}`
                    }
                    onPress={() => openBusiness(item.id)}
                    style={({ pressed }) => [
                      styles.line,
                      {
                        minHeight: sizes.touch,
                        gap: space[8],
                        padding: space[12],
                        backgroundColor: pressed
                          ? colors.primarySoft
                          : colors.surface,
                      },
                    ]}
                  >
                    <View
                      style={[
                        styles.icon,
                        {
                          width: sizes.brandMark,
                          height: sizes.brandMark,
                          borderRadius: radius.control,
                          backgroundColor: plumbing
                            ? colors.plumbingSoft
                            : colors.electricalSoft,
                        },
                      ]}
                    >
                      <Icon
                        size={sizes.smallIcon}
                        color={plumbing ? colors.plumbing : colors.electrical}
                        accessible={false}
                      />
                    </View>
                    <View style={styles.fill}>
                      <AppText variant="label">{label}</AppText>
                      {item.name !== label ? (
                        <AppText variant="meta" color="muted">
                          {item.name}
                        </AppText>
                      ) : null}
                    </View>
                    {count === undefined ? null : (
                      <AppText variant="meta" color="muted">
                        {count} {count === 1 ? 'branch' : 'branches'}
                      </AppText>
                    )}
                  </Pressable>
                </React.Fragment>
              );
            })}
          </Card>
        </>
      ) : null}
      <SectionHeader title="Contact" />
      <Card style={{ padding: space[12], gap: space[8] }}>
        <View style={[styles.line, { gap: space[8] }]}>
          <MapPinIcon
            color={colors.primary}
            size={sizes.smallIcon}
            accessible={false}
          />
          <AppText variant="meta" style={styles.fill}>
            {company.address}
          </AppText>
        </View>
        <PublicContact
          phone={company.contactPhone}
          email={company.contactEmail}
          compact
        />
      </Card>
      <Button label="Message company" icon={MessagesIcon} onPress={contact} />
      <ReportLink
        target={{
          targetType: 'COMPANY',
          targetId: company.id,
          title: company.name,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  line: { flexDirection: 'row', alignItems: 'center' },
  fill: { flex: 1 },
  icon: { alignItems: 'center', justifyContent: 'center' },
  businessCard: { padding: 0, gap: 0, overflow: 'hidden' },
});
