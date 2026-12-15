import React from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import {
  DropletIcon,
  ImageIcon,
  MapPinIcon,
  MessageSquareIcon,
  ZapIcon,
} from '../../components/icons';
import { EmptyState } from '../../components/States';
import { Card, Divider, SectionHeader } from '../../components/Surfaces';
import { useAppTheme } from '../../theme/ThemeProvider';
import { ReportLink } from '../admin/ReportLinks';
import type { ReviewListPage } from '../reviews/reviewApi';
import { RatingStars, reviewDate } from '../reviews/reviewPresentation';
import type { ShowcaseItem } from '../showcase/api';
import type { PublicCompany } from './discoveryApi';
import { PublicContact, PublicPhoto, typeLabels } from './parts';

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
      <Button
        label="Contact company"
        icon={MessageSquareIcon}
        onPress={contact}
      />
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

export function CompanyReviewsTab({
  page,
  openReviews,
}: {
  page: ReviewListPage;
  openReviews: () => void;
}) {
  const { colors, sizes, space } = useAppTheme();
  const { average, count } = page.rating;
  const noun = count === 1 ? 'review' : 'reviews';
  if (average === null) {
    return (
      <EmptyState
        title="No reviews yet"
        message="Customer feedback will appear after someone reviews an inquiry."
      />
    );
  }
  return (
    <View style={{ gap: space[8] }}>
      <Card
        style={[
          styles.banner,
          { backgroundColor: colors.primarySoft, padding: space[12] },
        ]}
      >
        <View style={[styles.line, { gap: space[4] }]}>
          <AppText variant="display" color="primary">
            {average.toFixed(1)}
          </AppText>
          <AppText variant="meta" color="muted">
            / 5
          </AppText>
        </View>
        <View style={styles.bannerText}>
          <RatingStars value={average} size={sizes.smallIcon} />
          <AppText variant="meta" color="muted">
            {count} {noun} from customer inquiries
          </AppText>
        </View>
      </Card>
      <View style={[styles.split, { gap: space[4], paddingTop: space[4] }]}>
        <AppText variant="subtitle" accessibilityRole="header">
          Recent reviews
        </AppText>
        <AppText variant="meta" color="muted">
          Newest first
        </AppText>
      </View>
      {page.items.map(item => (
        <Card key={item.id} style={{ padding: space[12], gap: space[4] }}>
          <View style={[styles.split, { gap: space[4] }]}>
            <RatingStars value={item.stars} size={space[16]} />
            <AppText variant="meta" color="muted">
              {reviewDate.format(new Date(item.createdAt))}
            </AppText>
          </View>
          <AppText variant="meta" numberOfLines={4}>
            {item.text}
          </AppText>
        </Card>
      ))}
      <Button
        label={`View all ${count} ${noun}`}
        variant="secondary"
        onPress={openReviews}
      />
    </View>
  );
}

type PortfolioPost = Extract<ShowcaseItem, { caption: string }>;
const projectDate = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

function PortfolioCard({
  post,
  featured,
  open,
}: {
  post: PortfolioPost;
  featured: boolean;
  open: () => void;
}) {
  const { colors, radius, space } = useAppTheme();
  const [title, locationLine] = post.caption.trim().split(/\r?\n/, 2);
  const projectTitle = title?.trim() || 'Portfolio project';
  // Some published captions include a location line. Keep ordinary captions usable without one.
  const location = locationLine
    ?.trim()
    .match(/^(?:Location:\s*(.+)|Demo project\s*·\s*(.+?)(?:\.(?:\s|$)|$))/i);
  const details = [
    location?.[1] ?? location?.[2],
    projectDate.format(new Date(post.createdAt)),
  ]
    .filter(Boolean)
    .join(' · ');
  const count = post.media.length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`View project ${projectTitle}`}
      accessibilityHint={`${count} ${count === 1 ? 'photo' : 'photos'}`}
      onPress={open}
      style={({ pressed }) => [
        styles.project,
        {
          borderRadius: radius.card,
          borderColor: colors.border,
          backgroundColor: pressed ? colors.primarySoft : colors.surface,
        },
      ]}
    >
      <View>
        <PublicPhoto
          media={post.media[0] ?? null}
          title={`${projectTitle} photo`}
          aspectRatio={featured ? 2.65 : 1.75}
          edgeToEdge
        />
        <View
          style={[
            styles.photoCount,
            {
              backgroundColor: colors.feature,
              borderRadius: radius.control,
              right: space[8],
              bottom: space[8],
              paddingHorizontal: space[8],
              paddingVertical: space[4],
              gap: space[4],
            },
          ]}
        >
          <ImageIcon
            size={space[16]}
            color={colors.onFeature}
            accessible={false}
          />
          <AppText variant="label" color="onFeature">
            {count}
          </AppText>
        </View>
      </View>
      <View style={{ padding: space[8], gap: space[4] }}>
        <AppText variant={featured ? 'subtitle' : 'label'} numberOfLines={2}>
          {projectTitle}
        </AppText>
        <AppText variant="meta" color="muted">
          {details}
        </AppText>
      </View>
    </Pressable>
  );
}

export function CompanyPortfolioTab({
  items,
  hasMore,
  openPortfolio,
  openProject,
}: {
  items: ShowcaseItem[];
  hasMore: boolean;
  openPortfolio: () => void;
  openProject: (postId: string) => void;
}) {
  const { space, sizes } = useAppTheme();
  const { width, fontScale } = useWindowDimensions();
  const columns = width >= sizes.widePhone - space[40] && fontScale <= 1.25;
  const [featured, ...projects] = items.filter(
    (item): item is PortfolioPost => 'caption' in item,
  );
  if (!featured) {
    return (
      <EmptyState
        title="No portfolio projects yet"
        message="Published photos from this company will appear here."
      />
    );
  }
  const count = projects.length + 1;
  return (
    <View style={{ gap: space[8] }}>
      <View style={[styles.split, { gap: space[8] }]}>
        <AppText variant="subtitle" accessibilityRole="header">
          Project portfolio
        </AppText>
        <AppText variant="meta" color="muted">
          {hasMore
            ? `${count} recent projects`
            : `${count} ${count === 1 ? 'project' : 'projects'}`}
        </AppText>
      </View>
      <PortfolioCard
        post={featured}
        featured
        open={() => openProject(featured.id)}
      />
      {projects.length ? (
        <View style={[columns && styles.columns, { gap: space[8] }]}>
          {projects.map(post => (
            <View key={post.id} style={columns ? styles.fill : undefined}>
              <PortfolioCard
                post={post}
                featured={!columns}
                open={() => openProject(post.id)}
              />
            </View>
          ))}
        </View>
      ) : null}
      <Button
        label="View full portfolio"
        variant="secondary"
        onPress={openPortfolio}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  banner: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center' },
  bannerText: { flexGrow: 1, flexShrink: 1 },
  line: { flexDirection: 'row', alignItems: 'center' },
  split: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  columns: { flexDirection: 'row' },
  fill: { flex: 1 },
  icon: { alignItems: 'center', justifyContent: 'center' },
  businessCard: { padding: 0, gap: 0, overflow: 'hidden' },
  project: { overflow: 'hidden', borderWidth: 1 },
  photoCount: {
    position: 'absolute',
    flexDirection: 'row',
    alignItems: 'center',
  },
});
