import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import AppHeader from '@/components/app-header';
import { BodyText, Card, Eyebrow, Heading, useAppColors } from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import { getBook } from '@/lib/content';
import { getBookmarks, toggleBookmark, type SavedBookmark } from '@/lib/storage';

export default function BookmarksScreen() {
  const router = useRouter();
  const colors = useAppColors();
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>([]);

  const load = useCallback(() => {
    let active = true;
    getBookmarks().then((values) => {
      if (active) setBookmarks(values);
    });
    return () => {
      active = false;
    };
  }, []);

  useFocusEffect(load);

  const remove = async (bookmark: SavedBookmark) => {
    setBookmarks(await toggleBookmark(bookmark));
  };

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <AppHeader />
      <View style={styles.intro}>
        <Eyebrow>SAVED PLACES</Eyebrow>
        <Heading style={styles.title}>Bookmarks</Heading>
        <BodyText>Return to a topic you wanted to read again.</BodyText>
      </View>

      {bookmarks.length === 0 ? (
        <Card style={styles.empty}>
          <BodyText>No bookmarks yet. Save a place from the reader’s bottom bar.</BodyText>
        </Card>
      ) : null}

      {bookmarks.map((bookmark) => {
        const book = getBook(bookmark.slug);
        return (
          <View
            key={bookmark.id}
            style={[styles.bookmark, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
            <Pressable
              accessibilityRole="button"
              style={styles.main}
              onPress={() => router.push(`/book/${bookmark.slug}?sectionNo=${bookmark.sectionNo}`)}>
              <Text style={[styles.book, { color: Palette.accentStrong }]} numberOfLines={1}>
                {book?.title ?? bookmark.bookTitle}
              </Text>
              <Text style={[styles.titleText, { color: colors.text }]} numberOfLines={2}>{bookmark.sectionTitle}</Text>
              <BodyText style={styles.preview} numberOfLines={3}>{bookmark.preview}</BodyText>
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Remove bookmark"
              onPress={() => remove(bookmark)}
              style={({ pressed }) => [styles.remove, pressed && styles.pressed]}>
              <SymbolView name={{ ios: 'bookmark.fill', android: 'bookmark_added', web: 'bookmark_added' }} size={18} tintColor={Palette.accentStrong} />
            </Pressable>
          </View>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 800, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 32, gap: 16 },
  intro: { gap: 8, paddingTop: 8 },
  title: { fontSize: 38, lineHeight: 44 },
  empty: { padding: 20 },
  bookmark: { borderWidth: 1, borderRadius: 6, padding: 14, flexDirection: 'row', gap: 10 },
  main: { flex: 1, gap: 5 },
  book: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  titleText: { fontFamily: Fonts.serif, fontSize: 20, lineHeight: 26 },
  preview: { fontSize: 13, lineHeight: 20 },
  remove: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.68 },
});
