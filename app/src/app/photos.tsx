// Every target photo in one place, searchable — until now a photo was
// reachable only from the one series that owned it, so there was no way to
// look back over a season's targets (maintainer, 2026-09-11).
//
// Share is the only export: the OS sheet already covers copying, saving to
// the gallery and sending onward, and owning those flows ourselves would be
// three more things to keep working on two platforms.
import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Card } from '@/components/card';
import { ChoiceChips } from '@/components/choice-chips';
import { EmptyState } from '@/components/empty-state';
import { Screen } from '@/components/screen';
import { TextField } from '@/components/text-field';
import { ThemedText } from '@/components/themed-text';

import { db } from '@/db/client';
import { listSeriesPhotos } from '@/db/queries/photos';
import { useSessionName } from '@/features/sessions/use-session-name';
import {
  filterPhotosByFacets,
  groupPhotosByDay,
  photoFacetValues,
  searchPhotos,
  type GalleryPhoto,
  type PhotoFacet,
  type PhotoFacetSelection,
} from '@/features/photos/filter';
import { disciplineLabel, weaponGroupName } from '@/features/session/labels';
import { seriesLabel } from '@/features/session/series-label';
import { shareExistingFile } from '@/platform/share-file';
import { resolveSeriesPhotoUri, seriesPhotoGone } from '@/platform/sync-photos';
import { Radius, Spacing } from '@/theme/tokens';
import { useDateFormat } from '@/features/dates/use-date-format';

export default function PhotosScreen() {
  const { t } = useTranslation();
  const dates = useDateFormat();
  const router = useRouter();
  const [query, setQuery] = useState('');
  const [facets, setFacets] = useState<PhotoFacetSelection>({});

  // Read once: the gallery is a snapshot, and a photo cannot appear while it
  // is open without leaving the screen first.
  // Unnamed sessions read in the app's language, and are searched that way.
  const sessionName = useSessionName();
  const all = useMemo<GalleryPhoto[]>(
    () =>
      listSeriesPhotos(db).map((photo) => ({
        ...photo,
        sessionName: sessionName({
          name: photo.sessionName,
          type: photo.sessionType,
          startedAt: photo.startedAt,
        }),
        disciplineName: photo.disciplineId ? disciplineLabel(t, photo.disciplineId) : undefined,
        weaponGroupName: photo.weaponGroup ? weaponGroupName(t, photo.weaponGroup) : undefined,
      })),
    [sessionName, t],
  );
  // Firearm ids are what the rows carry; the chips have to say make + model.
  const firearmNames = useMemo(() => {
    const names: Record<string, string> = {};
    for (const photo of all) {
      if (!photo.firearmId || names[photo.firearmId]) continue;
      names[photo.firearmId] = [photo.firearmMake, photo.firearmModel]
        .filter((part): part is string => !!part)
        .join(' ');
    }
    return names;
  }, [all]);
  const groups = useMemo(
    () => groupPhotosByDay(searchPhotos(filterPhotosByFacets(all, facets), query)),
    [all, query, facets],
  );

  /**
   * A chip row per facet, offered only when there is something to choose
   * between — one value narrows nothing and would be chrome.
   */
  function facetRow(facet: PhotoFacet, label: (value: string) => string) {
    const values = photoFacetValues(all, facet);
    if (values.length < 2) return null;
    const selected = facets[facet] ?? null;
    return (
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
        {/* Choice Chips, the one control for picking among many (#822). */}
        <ChoiceChips
          options={[
            { value: ALL, label: t('photos.allOf'), testID: `photos-${facet}-all` },
            ...values.map((value) => ({
              value,
              label: label(value),
              testID: `photos-${facet}-${value}`,
            })),
          ]}
          value={[selected ?? ALL]}
          onChange={([tapped]) =>
            setFacets((current) => ({
              ...current,
              // Tapping the active chip clears it, so a filter can be undone
              // without hunting for the "all" chip.
              [facet]:
                tapped === undefined || tapped === ALL || current[facet] === tapped ? null : tapped,
            }))
          }
          style={styles.chips}
        />
      </ScrollView>
    );
  }

  const shown = groups.reduce((sum, group) => sum + group.photos.length, 0);

  async function onShare(photo: GalleryPhoto) {
    const uri = resolveSeriesPhotoUri(photo.photoUri);
    if (!uri || seriesPhotoGone(photo.photoUri)) return;
    await shareExistingFile(uri, 'image/jpeg', 'public.jpeg');
  }

  if (all.length === 0) {
    return (
      <Screen>
        <EmptyState title={t('photos.emptyTitle')} body={t('photos.emptyBody')} />
      </Screen>
    );
  }

  return (
    <Screen scroll={false}>
      <TextField
        value={query}
        onChangeText={setQuery}
        placeholder={t('photos.searchPlaceholder')}
        autoCapitalize="none"
        autoCorrect={false}
        testID="photos-search"
      />

      {facetRow('location', (value) => value)}
      {facetRow('disciplineId', (value) => disciplineLabel(t, value))}
      {facetRow('firearmId', (value) => firearmNames[value] ?? value)}
      {facetRow('weaponGroup', (value) => weaponGroupName(t, value))}

      <ThemedText type="small" themeColor="textSecondary" testID="photos-count">
        {t('photos.count', { shown, total: all.length })}
      </ThemedText>

      <ScrollView contentContainerStyle={styles.content}>
        {groups.length === 0 && (
          <ThemedText themeColor="textSecondary" testID="photos-no-match">
            {t('photos.noMatch')}
          </ThemedText>
        )}
        {groups.map((group) => (
          <Card key={group.day}>
            <ThemedText type="smallBold">{dates.day(group.day)}</ThemedText>
            <View style={styles.grid}>
              {group.photos.map((photo) => {
                const gone = seriesPhotoGone(photo.photoUri);
                const uri = gone ? null : resolveSeriesPhotoUri(photo.photoUri);
                return (
                  <Pressable
                    key={photo.seriesId}
                    accessibilityRole="button"
                    accessibilityLabel={t('photos.openLabel', {
                      session: photo.sessionName,
                      series: seriesLabel(t, photo.number),
                    })}
                    onPress={() =>
                      router.push(
                        `/session/${photo.sessionId}/photo?pos=${photo.position}&from=gallery`,
                      )
                    }
                    onLongPress={() => void onShare(photo)}
                    testID={`photo-${photo.seriesId}`}
                    style={styles.tile}
                  >
                    {uri ? (
                      <Image source={{ uri }} style={styles.thumb} contentFit="cover" />
                    ) : (
                      // Gone from this device, or synced and not downloaded yet.
                      <View style={[styles.thumb, styles.missing]}>
                        <ThemedText type="small" themeColor="textSecondary">
                          {t(gone ? 'photos.missing' : 'photos.notDownloaded')}
                        </ThemedText>
                      </View>
                    )}
                    <ThemedText type="small" numberOfLines={1}>
                      {photo.sessionName}
                    </ThemedText>
                    <ThemedText type="small" themeColor="textSecondary">
                      {seriesLabel(t, photo.number)}
                    </ThemedText>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        ))}
      </ScrollView>
    </Screen>
  );
}

const TILE = '31%';

/** The "All" chip's value: not a value any facet can hold. */
const ALL = '\u0000all';

const styles = StyleSheet.create({
  content: { paddingBottom: Spacing.six, gap: Spacing.three },
  filterRow: { flexGrow: 0 },
  // One scrolling line, as before, rather than a wrapping block.
  chips: { flexWrap: 'nowrap' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two },
  tile: { width: TILE, gap: Spacing.one },
  thumb: { width: '100%', aspectRatio: 1, borderRadius: Radius.medium },
  missing: { alignItems: 'center', justifyContent: 'center', padding: Spacing.two },
});
