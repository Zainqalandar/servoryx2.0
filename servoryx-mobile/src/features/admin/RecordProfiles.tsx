import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  CompanyGroup,
  CompanyHero,
  CompanyRow,
} from '../../components/CompanySurfaces';
import {
  Building2Icon,
  ClockIcon,
  DropletIcon,
  EyeIcon,
  InfoIcon,
  ListIcon,
  MailIcon,
  MapPinIcon,
  PackageIcon,
  PhoneIcon,
  UserRoundIcon,
  WrenchIcon,
  ZapIcon,
  type LucideIcon,
} from '../../components/icons';
import { Card } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { CompanyBranchMap } from '../discovery/CompanyBranchMap';
import { formattedPrice, PublicPhoto } from '../discovery/parts';
import type { AdminRecord, RecordKind } from './api';
import { formatStatus, showDate } from './shared';

export function useRecordLinks(data: AdminRecord) {
  const navigation = useNavigation<NativeStackNavigationProp<AppStack>>();
  function inspect(kind: RecordKind, id: string) {
    navigation.push('AdminRecordDetail', { kind, id });
  }
  function list(kind: RecordKind) {
    navigation.push('AdminRecords', {
      kind,
      parentId: data.id,
      title: data.name,
    });
  }
  return { inspect, list };
}

export function Field({
  label,
  value,
  icon: Icon,
}: {
  label: string;
  value?: string | null;
  icon?: LucideIcon;
}) {
  const { colors, space, sizes } = useAppTheme();
  if (!value) return null;
  return (
    <View
      style={[
        styles.field,
        {
          minHeight: sizes.touch,
          gap: space[8],
          paddingHorizontal: space[12],
          paddingVertical: space[8],
        },
      ]}
    >
      {Icon ? (
        <Icon color={colors.muted} size={sizes.smallIcon} accessible={false} />
      ) : null}
      <AppText variant="meta" color="muted">
        {label}
      </AppText>
      <AppText variant="label" style={styles.value} selectable>
        {value}
      </AppText>
    </View>
  );
}

export function Created({ data }: { data: AdminRecord }) {
  return (
    <AppText variant="meta" color="muted">
      Created {showDate(data.createdAt)}
    </AppText>
  );
}

export function Identity({
  data,
  children,
}: {
  data: AdminRecord;
  children: React.ReactNode;
}) {
  const { space, sizes } = useAppTheme();
  return (
    <View style={[styles.row, { gap: space[12] }]}>
      <PublicPhoto
        media={data.details.logo ?? null}
        title={data.name + ' logo'}
        thumbnail
        thumbnailSize={sizes.avatar}
        fit="contain"
        placeholder={Building2Icon}
      />
      <View style={[styles.fill, { gap: space[4] }]}>
        <AppText variant="section" accessibilityRole="header">
          {data.name}
        </AppText>
        {children}
      </View>
    </View>
  );
}

export function TradePhoto({ data }: { data: AdminRecord }) {
  const { colors, space, radius, sizes } = useAppTheme();
  const business = data.kind === 'BUSINESS';
  const product = data.kind === 'PRODUCT';
  const trade = data.businessType ?? data.details.trade;
  const electric = trade === 'ELECTRICAL';
  const Icon = electric ? ZapIcon : DropletIcon;
  const tone = electric ? 'electrical' : 'plumbing';
  const media = business ? data.details.cover : data.details.image;
  if (business && !media) return null;
  return (
    <View>
      <PublicPhoto
        media={media ?? null}
        title={data.name}
        aspectRatio={business ? 2.8 : 1.9}
        edgeToEdge
        fit={product ? 'contain' : 'cover'}
        showFailure
        subtle={product}
        placeholder={product ? PackageIcon : WrenchIcon}
      />
      {trade && !product ? (
        <View
          style={[
            styles.tag,
            {
              gap: space[4],
              top: space[8],
              right: space[8],
              padding: space[8],
              borderRadius: radius.control,
              backgroundColor:
                colors[electric ? 'electricalSoft' : 'plumbingSoft'],
            },
          ]}
        >
          <Icon
            accessible={false}
            size={sizes.smallIcon}
            color={colors[tone]}
          />
          <AppText variant="label" color={tone}>
            {formatStatus(trade)}
          </AppText>
        </View>
      ) : null}
    </View>
  );
}

export function ParentLinks({ data }: { data: AdminRecord }) {
  const { inspect } = useRecordLinks(data);
  const d = data.details;
  const electric = d.trade === 'ELECTRICAL';
  return (
    <CompanyGroup title={data.kind === 'BRANCH' ? undefined : 'Listed by'}>
      {data.companyId ? (
        <CompanyRow
          title={d.companyName ?? 'Parent company'}
          detail="Company"
          icon={Building2Icon}
          onPress={() => inspect('COMPANY', data.companyId!)}
        />
      ) : null}
      {data.businessId ? (
        <CompanyRow
          title={d.businessName ?? 'Parent business'}
          detail={d.trade ? formatStatus(d.trade) + ' business' : 'Business'}
          icon={d.trade ? (electric ? ZapIcon : DropletIcon) : ListIcon}
          tone={d.trade ? (electric ? 'electrical' : 'plumbing') : 'primary'}
          onPress={() => inspect('BUSINESS', data.businessId!)}
        />
      ) : null}
    </CompanyGroup>
  );
}

export function ListingProfile({ data }: { data: AdminRecord }) {
  const { space } = useAppTheme();
  const { inspect } = useRecordLinks(data);
  const d = data.details;
  const product = data.kind === 'PRODUCT';
  return (
    <>
      <Card style={styles.photoCard}>
        <TradePhoto data={data} />
        <View style={{ padding: space[16], gap: space[12] }}>
          <AppText variant="section" accessibilityRole="header">
            {data.name}
          </AppText>
          {d.price ? (
            <View style={[styles.wrap, { gap: space[8] }]}>
              <AppText variant="subtitle" color="primary">
                {formattedPrice(d.price)}
              </AppText>
              <AppText variant="meta" color="muted">
                {product ? 'Listed price' : 'Base price'}
              </AppText>
            </View>
          ) : null}
          {d.description ? <AppText>{d.description}</AppText> : null}
        </View>
      </Card>
      <CompanyGroup>
        {product && data.published !== null ? (
          <Field
            label="Company publication"
            icon={EyeIcon}
            value={data.published ? 'Published' : 'Unpublished'}
          />
        ) : null}
        {data.categoryId ? (
          <CompanyRow
            title={d.categoryName ?? 'Category'}
            detail="Service category"
            icon={ListIcon}
            onPress={() => inspect('CATEGORY', data.categoryId!)}
          />
        ) : null}
      </CompanyGroup>
      <ParentLinks data={data} />
      <Created data={data} />
    </>
  );
}

const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
function schedule(hours: AdminRecord['details']['hours']) {
  const rows: { start: number; end: number; text: string }[] = [];
  for (const day of [...hours].sort(
    (a, b) => ((a.weekday + 6) % 7) - ((b.weekday + 6) % 7),
  )) {
    const text =
      day.intervals
        .map(
          slot =>
            slot.open +
            ' – ' +
            slot.close +
            (slot.overnight ? ' next day' : ''),
        )
        .join('\n') || 'Closed';
    const previous = rows.at(-1);
    if (
      previous &&
      previous.text === text &&
      (previous.end + 1) % 7 === day.weekday
    )
      previous.end = day.weekday;
    else rows.push({ start: day.weekday, end: day.weekday, text });
  }
  return rows;
}

export function BranchProfile({ data }: { data: AdminRecord }) {
  const { space, colors, radius } = useAppTheme();
  const d = data.details;
  const { inspect } = useRecordLinks(data);
  const { companyId, businessId } = data;
  const [focus, setFocus] = React.useState(false);
  const points = React.useMemo(
    () =>
      d.location
        ? [{ id: data.id, name: data.name, location: d.location }]
        : [],
    [data.id, data.name, d.location],
  );
  return (
    <>
      <View>
        <AppText variant="title" accessibilityRole="header">
          {data.name}
        </AppText>
        <View style={styles.wrap}>
          {companyId ? (
            <Button
              compact
              label={d.companyName ?? 'Company'}
              icon={Building2Icon}
              variant="ghost"
              onPress={() => inspect('COMPANY', companyId)}
            />
          ) : null}
          {businessId ? (
            <Button
              compact
              label={d.businessName ?? 'Business'}
              icon={
                d.trade === 'PLUMBING'
                  ? DropletIcon
                  : d.trade === 'ELECTRICAL'
                  ? ZapIcon
                  : ListIcon
              }
              variant="ghost"
              onPress={() => inspect('BUSINESS', businessId)}
            />
          ) : null}
        </View>
      </View>
      {points.length ? (
        <CompanyBranchMap
          items={points}
          online
          compact
          selectedId={data.id}
          markerAction={focus ? 'Zoom in on' : 'Zoom out from'}
          focus={focus ? { id: data.id } : undefined}
          select={() => setFocus(current => !current)}
        />
      ) : null}
      <View style={[styles.row, { gap: space[8] }]}>
        <MapPinIcon
          color={colors.primary}
          size={space[20]}
          accessible={false}
        />
        <View style={styles.fill}>
          <AppText selectable>
            {[d.address, data.city, data.countryCode]
              .filter(Boolean)
              .join(', ')}
          </AppText>
          {d.location ? (
            <AppText variant="meta" color="muted" selectable>
              {d.location.latitude}, {d.location.longitude}
            </AppText>
          ) : null}
        </View>
      </View>
      {d.hours.length ? (
        <View style={{ gap: space[8] }}>
          <CompanyGroup title="Working hours">
            {schedule(d.hours).map(row => (
              <Field
                key={row.start}
                icon={ClockIcon}
                label={
                  row.start === row.end
                    ? days[row.start]
                    : days[row.start] + ' – ' + days[row.end]
                }
                value={row.text}
              />
            ))}
          </CompanyGroup>
          {d.timezone ? (
            <AppText variant="meta" color="muted">
              Local time · {d.timezone}
            </AppText>
          ) : null}
        </View>
      ) : null}
      {d.serviceAreas.length ? (
        <View style={{ gap: space[8] }}>
          <AppText variant="subtitle">Service areas</AppText>
          <View style={[styles.wrap, { gap: space[8] }]}>
            {d.serviceAreas.map(area => (
              <AppText
                key={area}
                variant="label"
                style={{
                  padding: space[8],
                  borderRadius: radius.control,
                  backgroundColor: colors.surface,
                }}
              >
                {area}
              </AppText>
            ))}
          </View>
        </View>
      ) : null}
      <CompanyGroup>
        {d.contactPhone ? (
          <Field icon={PhoneIcon} label="Contact" value={d.contactPhone} />
        ) : null}
        {d.currency ? <Field label="Currency" value={d.currency} /> : null}
      </CompanyGroup>
      <Created data={data} />
    </>
  );
}

export function LatestDecision({ data }: { data: AdminRecord }) {
  const latest = data.audit[0];
  if (!latest) return null;
  return (
    <CompanyGroup title="Latest decision">
      <CompanyRow
        icon={ClockIcon}
        title={formatStatus(latest.action)}
        detail={[latest.actorName, showDate(latest.createdAt)]
          .filter(Boolean)
          .join(' · ')}
      >
        {latest.previousState || latest.newState ? (
          <AppText variant="label" color="primary">
            {[latest.previousState, latest.newState]
              .filter(Boolean)
              .map(v => formatStatus(v!))
              .join(' → ')}
          </AppText>
        ) : null}
        {latest.note ? <AppText variant="meta">{latest.note}</AppText> : null}
      </CompanyRow>
    </CompanyGroup>
  );
}

export function AccountProfile({ data }: { data: AdminRecord }) {
  const { colors, sizes, radius, space } = useAppTheme();
  const initials = data.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(word => Array.from(word)[0]?.toUpperCase())
    .join('');
  const role = data.role ? formatStatus(data.role) : '';
  return (
    <>
      <CompanyHero>
        <View style={[styles.row, { gap: space[12] }]}>
          <View
            style={[
              styles.avatar,
              {
                width: sizes.avatar,
                height: sizes.avatar,
                borderRadius: radius.pill,
                backgroundColor: colors.accountAvatar,
              },
            ]}
          >
            <AppText
              variant="section"
              color="onFeature"
              maxFontSizeMultiplier={1.3}
            >
              {initials}
            </AppText>
          </View>
          <View style={styles.fill}>
            <AppText variant="section" color="onFeature">
              {data.name}
            </AppText>
            <AppText variant="meta" color="featureMuted">
              {role} account
            </AppText>
          </View>
        </View>
      </CompanyHero>
      <CompanyGroup title="Account information">
        <Field label="Email" icon={MailIcon} value={data.email} />
        <Field label="Role" icon={UserRoundIcon} value={role} />
        <Field
          label="Joined"
          icon={ClockIcon}
          value={showDate(data.createdAt)}
        />
      </CompanyGroup>
      <LatestDecision data={data} />
      {data.role === 'OWNER' ? (
        <Card
          style={{
            padding: space[12],
            backgroundColor: colors.primarySoft,
            gap: space[4],
          }}
        >
          <View style={[styles.row, { gap: space[8] }]}>
            <InfoIcon
              color={colors.primary}
              size={sizes.smallIcon}
              accessible={false}
            />
            <AppText variant="label">Owner access</AppText>
          </View>
          <AppText variant="meta">
            Blocking signs the owner out and deactivates their company.
            Reactivate the company separately.
          </AppText>
        </Card>
      ) : null}
    </>
  );
}

export const styles = StyleSheet.create({
  fill: { flex: 1, minWidth: 0 },
  row: { flexDirection: 'row', alignItems: 'center' },
  avatar: { alignItems: 'center', justifyContent: 'center' },
  tag: { position: 'absolute', flexDirection: 'row', alignItems: 'center' },
  field: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  value: { textAlign: 'right', flexGrow: 1, flexShrink: 1 },
  wrap: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  photoCard: { padding: 0, gap: 0, overflow: 'hidden' },
});
