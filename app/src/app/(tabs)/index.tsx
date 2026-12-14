// Home (#822, direction A "Instrument"): what to do today leads, not lifetime
// counts. Top to bottom:
//
// 1. The licence status in words, which can change what you do today.
// 2. The next action: New Session, the one primary button, named for the
//    screen it opens. Beside it, the last session's discipline and firearm,
//    which that screen preselects (`lastSessionDefaults`); Change opens the
//    same form to pick another.
// 3. Recent sessions, newest first, with All Sessions for the rest. The
//    newest has no card of its own: it repeated the first row (maintainer,
//    2026-12-14).
//
// The lifetime totals (shots, sessions, competitions) moved to Statistics,
// and the New Session button no longer floats over the list: Start does its
// job from the top of the screen.
import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { Swipeable } from 'react-native-gesture-handler';

import { Button } from '@/components/button';
import { ConfirmSheet } from '@/components/confirm-sheet';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { SwipeAction } from '@/components/swipe-action';
import { ThemedText } from '@/components/themed-text';
import { db } from '@/db/client';
import { deleteSessionAndSeries } from '@/db/queries/round-count';
import { nextSessionDeadline } from '@/features/compliance/next-session';
import { useComplianceProfile } from '@/features/compliance/use-compliance-profile';
import { useOverallLicenseActivity } from '@/features/compliance/use-license-activity';
import { useDateFormat } from '@/features/dates/use-date-format';
import { type HomeSessionRow } from '@/features/home/home-session-row';
import { LicenseActivityLine } from '@/features/home/license-activity-line';
import { useHomeData } from '@/features/home/use-home-data';
import { useTabScrollToTop } from '@/hooks/use-tab-scroll-to-top';
import { useFeatures } from '@/features/settings/feature-visibility';
import { disciplineLabel } from '@/features/session/labels';
import { SessionRow } from '@/features/sessions/session-row';
import { Spacing } from '@/theme/tokens';

export default function HomeScreen() {
  const { t } = useTranslation();
  const dates = useDateFormat();
  const router = useRouter();
  const { latestSessions, start, refresh } = useHomeData();
  const { profile } = useComplianceProfile();
  const features = useFeatures();
  const { overall, lapseIso } = useOverallLicenseActivity(profile);
  const [pendingDelete, setPendingDelete] = useState<HomeSessionRow | null>(null);
  const scrollRef = useTabScrollToTop();

  const onNewSession = () => router.push('/session/new');

  function onConfirmDelete() {
    if (!pendingDelete) return;
    deleteSessionAndSeries(db, pendingDelete.id);
    setPendingDelete(null);
    refresh();
  }

  const recent = latestSessions;
  const allSessions = (
    <Button
      variant="text"
      testID="home-see-all-sessions"
      label={t('homeA.allSessions')}
      onPress={() => router.push('/sessions')}
    />
  );

  return (
    <Screen scrollRef={scrollRef}>
      <ScreenTitle>{t('home.title')}</ScreenTitle>

      {/* The status opens the License Check, which says what to do about it (#804). */}
      {features.licenseActivity && profile && overall && (
        <LicenseActivityLine
          testID="home-license-check"
          status={overall}
          detail={
            lapseIso
              ? t('compliance.nextSessionBy', { date: dates.date(nextSessionDeadline(lapseIso)) })
              : null
          }
          onPress={() => router.push('/compliance')}
        />
      )}

      {recent.length === 0 || start === null ? (
        <EmptyState
          title={t('home.emptyTitle')}
          body={t('home.emptyBody')}
          ctaLabel={t('home.emptyCta')}
          onPressCta={onNewSession}
        />
      ) : (
        <>
          <View style={styles.next}>
            <Button
              variant="primary"
              testID="home-start"
              label={t('home.newSession')}
              onPress={onNewSession}
            />
            <View style={styles.nextDetail}>
              <ThemedText
                type="small"
                themeColor="textSecondary"
                style={styles.nextFirearm}
                testID="home-start-firearm"
              >
                {[
                  start.disciplineId ? disciplineLabel(t, start.disciplineId) : null,
                  start.firearmName,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </ThemedText>
              <Button
                variant="text"
                testID="home-change"
                label={t('homeA.change')}
                onPress={onNewSession}
              />
            </View>
          </View>

          {recent.length > 0 ? (
            <View style={styles.list}>
              <View style={styles.listHeader}>
                <ThemedText type="smallBold" accessibilityRole="header">
                  {t('homeA.recent')}
                </ThemedText>
                {allSessions}
              </View>
              {recent.map((session, index) => (
                <Swipeable
                  key={session.id}
                  overshootRight={false}
                  renderRightActions={() => (
                    <View style={styles.rowActions}>
                      <SwipeAction
                        kind="share"
                        label={t('home.shareSession')}
                        onPress={() => router.push(`/session/${session.id}/share`)}
                        testID={`home-session-${index}-share`}
                      />
                      <SwipeAction
                        kind="delete"
                        label={t('common.deleteSession')}
                        onPress={() => setPendingDelete(session)}
                        testID={`home-session-${index}-delete`}
                      />
                    </View>
                  )}
                >
                  <SessionRow
                    testID={`home-session-${index}`}
                    session={session}
                    onPress={() => router.push(`/session/${session.id}`)}
                  />
                </Swipeable>
              ))}
            </View>
          ) : null}
        </>
      )}
      <ConfirmSheet
        visible={pendingDelete !== null}
        title={t('common.deleteSessionConfirmTitle')}
        body={t('common.deleteSessionConfirmBody')}
        confirmLabel={t('common.deleteSession')}
        cancelLabel={t('common.cancel')}
        onConfirm={onConfirmDelete}
        onCancel={() => setPendingDelete(null)}
        destructive
        testID="delete-session-confirm"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  next: { gap: Spacing.one },
  nextDetail: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
  },
  nextFirearm: { flexShrink: 1 },
  listHeader: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  list: { gap: Spacing.one },
  rowActions: { flexDirection: 'row', gap: Spacing.one },
});
