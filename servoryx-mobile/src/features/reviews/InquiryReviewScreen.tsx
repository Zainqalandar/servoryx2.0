import React, { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AppStack } from '../../app/navigation/types';
import { AppText } from '../../components/AppText';
import { Button } from '../../components/Button';
import { StarIcon } from '../../components/icons';
import { KeyboardForm } from '../../components/Screen';
import {
  ErrorState,
  LoadingState,
  OfflineBanner,
  UnavailableState,
} from '../../components/States';
import { Card } from '../../components/Surfaces';
import { TextArea } from '../../components/TextField';
import { ApiError } from '../../services/http';
import { useSession } from '../../services/session';
import { useAppTheme } from '../../theme/ThemeProvider';
import { inquiryApi } from '../inquiries/inquiryApi';
import { ChatHeader } from '../inquiries/parts';
import { denied, useInquiryAccount } from '../inquiries/queries';
import { reviewApi, reviewInput } from './reviewApi';

function RatingChoice({
  value,
  onChange,
  disabled,
}: {
  value: number;
  onChange: (value: number) => void;
  disabled: boolean;
}) {
  const { colors, space, radius, sizes, motion } = useAppTheme();
  return (
    <View
      accessibilityRole="radiogroup"
      style={[styles.choices, { gap: space[4] }]}
    >
      {[1, 2, 3, 4, 5].map(star => (
        <Pressable
          key={star}
          accessibilityRole="radio"
          accessibilityLabel={`${star} ${star === 1 ? 'star' : 'stars'}`}
          accessibilityState={{ checked: star === value, disabled }}
          disabled={disabled}
          onPress={() => onChange(star)}
          style={({ pressed }) => ({
            minWidth: sizes.touch,
            minHeight: sizes.touch,
            justifyContent: 'center',
            alignItems: 'center',
            borderRadius: radius.control,
            backgroundColor:
              star === value ? colors.warningSoft : colors.transparent,
            opacity: pressed ? motion.pressedOpacity : 1,
          })}
        >
          <StarIcon
            size={sizes.icon}
            color={star <= value ? colors.warningInk : colors.muted}
            fill={star <= value ? colors.accent : undefined}
            accessible={false}
          />
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  choices: { flexDirection: 'row', flexWrap: 'wrap' },
});

export function InquiryReviewScreen({
  navigation,
  route,
}: NativeStackScreenProps<AppStack, 'InquiryReview'>) {
  const { inquiryId } = route.params;
  const account = useInquiryAccount();
  const online = useSession(state => state.online);
  const { colors, space } = useAppTheme();
  const client = useQueryClient();
  const [stars, setStars] = useState(0);
  const [text, setText] = useState('');
  const [validate, setValidate] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [sendError, setSendError] = useState<unknown>();
  const active = useRef<AbortController | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const reviewKey = ['reviews', account, inquiryId] as const;
  const status = useQuery({
    queryKey: reviewKey,
    queryFn: ({ signal }) => reviewApi.own(inquiryId, signal),
    enabled: !!account,
  });
  const inquiry = useQuery({
    queryKey: ['review-inquiry', account, inquiryId],
    queryFn: ({ signal }) => inquiryApi.detail(inquiryId, signal),
    enabled: !!account,
  });
  const parsed = reviewInput.safeParse({ stars, text });
  const fields =
    validate && !parsed.success
      ? parsed.error.flatten().fieldErrors
      : undefined;
  const error = status.error ?? inquiry.error;
  const unavailable = denied(error) || denied(sendError);
  const pending = !status.data || !inquiry.data;
  const submitted = status.data?.submitted;

  async function submit() {
    setValidate(true);
    if (!parsed.success || !online || active.current) return;
    const request = new AbortController();
    active.current = request;
    setSubmitting(true);
    setSendError(undefined);
    try {
      const result = await reviewApi.submit(
        inquiryId,
        parsed.data,
        request.signal,
      );
      if (!request.signal.aborted) {
        client.setQueryData(reviewKey, result);
        client.invalidateQueries({ queryKey: ['discovery'] });
      }
    } catch (failure) {
      if (!request.signal.aborted) {
        if (failure instanceof ApiError && failure.status === 409)
          await status.refetch();
        if (!request.signal.aborted) setSendError(failure);
      }
    } finally {
      active.current = null;
      if (!request.signal.aborted) setSubmitting(false);
    }
  }

  const review = status.data?.review;
  const offering = inquiry.data?.offering;
  return (
    <KeyboardForm avoidAndroidKeyboard style={{ gap: space[16] }}>
      <ChatHeader
        title={submitted ? 'Your review' : 'Write a review'}
        onBack={navigation.goBack}
      />
      {!online ? <OfflineBanner /> : null}
      {unavailable ? (
        <UnavailableState
          title="Review unavailable"
          message="Return to Inquiries to open an inquiry you can access."
        />
      ) : error ? (
        <ErrorState
          title="Could not open review"
          message="Try again to check your inquiry."
          onRetry={() => {
            status.refetch();
            inquiry.refetch();
          }}
        />
      ) : pending ? (
        online ? (
          <LoadingState label="Checking inquiry…" />
        ) : (
          <UnavailableState
            title="Review unavailable offline"
            message="Reconnect to open this inquiry’s review."
          />
        )
      ) : (
        <>
          {offering ? (
            <Card style={{ backgroundColor: colors.primarySoft }}>
              <AppText variant="subtitle">{offering.serviceName}</AppText>
              <AppText color="muted">
                {offering.companyName} · {offering.branchName}
              </AppText>
            </Card>
          ) : null}
          {submitted ? (
            <>
              <Card style={{ backgroundColor: colors.successSoft }}>
                <AppText variant="subtitle" color="success">
                  Review submitted
                </AppText>
                {review ? (
                  <>
                    <AppText color="primary">★ {review.stars} out of 5</AppText>
                    <AppText>{review.text}</AppText>
                  </>
                ) : (
                  <AppText color="muted">
                    This review is no longer available.
                  </AppText>
                )}
              </Card>
              <Button label="Back to inquiry" onPress={navigation.goBack} />
            </>
          ) : (
            <>
              <Card>
                <AppText variant="subtitle">Your rating</AppText>
                <RatingChoice
                  value={stars}
                  disabled={submitting}
                  onChange={setStars}
                />
                {stars ? (
                  <AppText color="primary">{stars} out of 5</AppText>
                ) : null}
                {fields?.stars ? (
                  <AppText color="danger" accessibilityRole="alert">
                    {fields.stars[0]}
                  </AppText>
                ) : null}
                <TextArea
                  label="Written feedback"
                  multiline
                  value={text}
                  onChangeText={setText}
                  editable={!submitting}
                  maxLength={3000}
                  error={fields?.text?.[0]}
                  placeholder="Share your experience with this inquiry."
                />
                <AppText variant="meta" color="muted">
                  Your rating and feedback will be public.
                </AppText>
              </Card>
              <Button
                label="Submit review"
                loading={submitting}
                disabled={!online}
                onPress={submit}
              />
              {sendError && online ? (
                <ErrorState
                  title="Could not submit your review"
                  message="Your feedback is still here."
                  onRetry={submit}
                />
              ) : null}
            </>
          )}
        </>
      )}
    </KeyboardForm>
  );
}
