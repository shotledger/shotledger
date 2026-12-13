// The Settings tab: a menu, nothing more.
//
// Every group is a drill-down (maintainer, #138: "like we have for account &
// sync — no setting shall be done directly under Settings"), which is also
// the answer to the screen being "very much scrolling": the pages behind the
// rows hold the switches, and this list holds the answers.
//
// Rows carry their current value where there is one worth reading without
// opening anything — the language, the theme, the rule sets in play.
import { useRouter } from 'expo-router';
import * as Linking from 'expo-linking';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { Card } from '@/components/card';
import { DEV_TOOLS_ENABLED } from '@/constants/flags';
import { effectiveRegulations } from '@shotledger/shared/src/regulations/registry';

import { ActionSheet } from '@/components/action-sheet';
import { ExternalLinkIcon } from '@/components/icons';
import { DrillDownRow } from '@/components/drill-down-row';
import { ListRow } from '@/components/list-row';
import { Screen } from '@/components/screen';
import { ScreenTitle } from '@/components/screen-title';
import { useRegulations } from '@/features/regulations/use-regulations';

import { SUPPORT_URL } from '@/constants/links';
import { useComplianceProfile } from '@/features/compliance/use-compliance-profile';
import { useFeatures } from '@/features/settings/feature-visibility';
import { useTabScrollToTop } from '@/hooks/use-tab-scroll-to-top';
import { useTheme } from '@/hooks/use-theme';
import { useAppSettings, type LanguageSetting, type ThemeSetting } from '@/state/app-settings';

export default function SettingsScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const { theme, language, setTheme, setLanguage } = useAppSettings();
  const colors = useTheme();
  // Language and Theme are three choices each: a sheet over this list, not a
  // page of its own that held one control and nothing else (#977).
  const [picker, setPicker] = useState<'none' | 'language' | 'theme'>('none');
  const closePicker = () => setPicker('none');
  const features = useFeatures();
  const scrollRef = useTabScrollToTop();

  // The short names of everything in effect, adoption included — "SPSF, ISSF,
  // SvSF" rather than only what has a switch turned on.
  const { enabled: enabledRegulations } = useRegulations();
  const effective = effectiveRegulations(enabledRegulations);
  const activeRegulationSummary =
    effective.length === 0
      ? t('regulations.settingsRowNone')
      : effective.map((regulation) => regulation.shortName).join(' · ');
  const { selection: complianceSelection } = useComplianceProfile();

  return (
    <Screen scrollRef={scrollRef}>
      <ScreenTitle>{t('settings.title')}</ScreenTitle>

      <Card>
        <DrillDownRow
          title={t('settings.personal')}
          subtitle={t('settings.personalSubtitle')}
          onPress={() => router.push('/settings/personal')}
          testID="settings-open-personal"
        />
        <DrillDownRow
          title={t('settings.featuresTitle')}
          subtitle={t('settings.featuresRowSubtitle')}
          onPress={() => router.push('/settings/features')}
          testID="settings-open-features"
        />
        <DrillDownRow
          title={t('settings.trackingTitle')}
          subtitle={t('settings.trackingRowSubtitle')}
          onPress={() => router.push('/settings/tracking')}
          testID="settings-open-tracking"
        />
        <DrillDownRow
          title={t('regulations.settingsRowTitle')}
          subtitle={activeRegulationSummary}
          onPress={() => router.push('/regulations')}
          testID="settings-open-regulations"
        />
        <DrillDownRow
          title={t('compliance.settingsTitle')}
          value={t(`compliance.profile${complianceSelection === 'se' ? 'Se' : 'None'}` as const)}
          onPress={() => router.push('/settings/compliance')}
          testID="settings-open-compliance"
        />
      </Card>

      <Card>
        <DrillDownRow
          title={t('settings.language')}
          value={t(LANGUAGE_LABEL[language])}
          onPress={() => setPicker('language')}
          testID="settings-open-language"
        />
        <DrillDownRow
          title={t('settings.theme')}
          value={t(THEME_LABEL[theme])}
          onPress={() => setPicker('theme')}
          testID="settings-open-theme"
        />
        <DrillDownRow
          title={t('settings.locationLookup')}
          subtitle={t('settings.locationRowSubtitle')}
          onPress={() => router.push('/settings/location')}
          testID="settings-open-location"
        />
      </Card>

      <Card>
        <DrillDownRow
          title={t('account.settingsRowTitle')}
          subtitle={t('account.settingsRowSubtitle')}
          onPress={() => router.push('/account')}
          testID="settings-open-account"
        />
        <DrillDownRow
          title={t('providers.sectionTitle')}
          subtitle={t('settings.externalSitesRowSubtitle')}
          onPress={() => router.push('/settings/external-sites')}
          testID="settings-open-external-sites"
        />
      </Card>

      <Card>
        <DrillDownRow
          title={t('settings.dataTitle')}
          subtitle={t('settings.dataRowSubtitle')}
          onPress={() => router.push('/settings/data')}
          testID="settings-open-data"
        />
        {/* Training data comes from scoring photos, so it goes with them (#801). */}
        {features.photos && (
          <DrillDownRow
            title={t('settings.trainingTitle')}
            subtitle={t('settings.trainingRowSubtitle')}
            onPress={() => router.push('/settings/training-data')}
            testID="settings-open-training-data"
          />
        )}
      </Card>

      <Card>
        <ListRow
          title={t('settings.supportDevelopment')}
          subtitle={t('settings.supportSubtitle')}
          onPress={() => void Linking.openURL(SUPPORT_URL)}
          trailing={<ExternalLinkIcon color={colors.textSecondary} size={16} />}
          testID="settings-support-development"
        />
        <DrillDownRow
          title={t('settings.about')}
          onPress={() => router.push('/about')}
          testID="settings-about"
        />
      </Card>

      {/* The only tap-path to /dev. A dev build reaches it by deep link, but a
          sideloaded release build built with EXPO_PUBLIC_ENABLE_DEV_TOOLS=1
          cannot — and that build exists so the maintainer can load demo data
          on a phone. */}
      {DEV_TOOLS_ENABLED && (
        <Card>
          <DrillDownRow
            title={t('settings.devSection')}
            onPress={() => router.push('/dev')}
            testID="settings-open-dev"
          />
        </Card>
      )}

      <ActionSheet
        visible={picker === 'language'}
        onClose={closePicker}
        title={t('settings.language')}
        actions={LANGUAGES.map((value) => ({
          key: `language-${value}`,
          label: t(LANGUAGE_LABEL[value]),
          selected: value === language,
          onPress: () => setLanguage(value),
        }))}
      />
      <ActionSheet
        visible={picker === 'theme'}
        onClose={closePicker}
        title={t('settings.theme')}
        actions={THEMES.map((value) => ({
          key: `theme-${value}`,
          label: t(THEME_LABEL[value]),
          selected: value === theme,
          onPress: () => setTheme(value),
        }))}
      />
    </Screen>
  );
}

const LANGUAGES: readonly LanguageSetting[] = ['system', 'sv', 'en'];
const LANGUAGE_LABEL = {
  system: 'settings.languageSystem',
  sv: 'settings.languageSv',
  en: 'settings.languageEn',
} as const satisfies Record<LanguageSetting, string>;

const THEMES: readonly ThemeSetting[] = ['system', 'light', 'dark'];
const THEME_LABEL = {
  system: 'settings.themeSystem',
  light: 'settings.themeLight',
  dark: 'settings.themeDark',
} as const satisfies Record<ThemeSetting, string>;
