import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import AppHeader from '@/components/app-header';
import BookCover from '@/components/book-cover';
import { BodyText, Card, Eyebrow, Heading, Pill, SectionTitle, useAppColors } from '@/components/ui';
import { Fonts, MaxContentWidth, Palette } from '@/constants/theme';
import { brand } from '@/lib/brand';
import { books, getBook, getBookProgressLabel } from '@/lib/content';
import { getLastRead, type LastRead } from '@/lib/storage';

export default function HomeScreen() {
  const router = useRouter();
  const colors = useAppColors();
  const featured = books[0];
  const [lastRead, setLastRead] = useState<LastRead | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getLastRead().then((value) => {
        if (active) setLastRead(value);
      });
      return () => {
        active = false;
      };
    }, [])
  );

  const lastBook = lastRead ? getBook(lastRead.slug) : undefined;
  const canContinue = Boolean(lastBook && lastRead && lastRead.ratio > 0.002);
  const primaryBook = canContinue && lastBook ? lastBook : featured;
  const primaryEyebrow = canContinue ? 'CONTINUE READING' : 'START READING';
  const primaryTitle = canContinue ? lastRead?.title : featured?.title;
  const primaryMeta = canContinue
    ? `${lastBook?.title} · ${Math.round((lastRead?.ratio ?? 0) * 100)}%`
    : 'Open the first edition in the collection';

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={[styles.content, { maxWidth: MaxContentWidth }]}>
      <AppHeader />

      <View style={styles.hero}>
        <Heading style={styles.title}>{brand.ui.homeTitle}</Heading>
      </View>

      {books.length === 0 ? (
        <Card style={styles.note}>
          <BodyText>{brand.ui.emptyLibrary}</BodyText>
        </Card>
      ) : null}

      {primaryBook ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/book/${primaryBook.slug}`)}
          style={({ pressed }) => [
            styles.primaryCard,
            { backgroundColor: colors.backgroundElement, borderColor: Palette.accentSoft },
            pressed && styles.pressed,
          ]}>
          <View style={styles.primaryText}>
            <Eyebrow>{primaryEyebrow}</Eyebrow>
            <Text style={[styles.primaryTitle, { color: colors.text }]} numberOfLines={1}>{primaryTitle}</Text>
            <Text style={[styles.primaryMeta, { color: colors.textTertiary }]} numberOfLines={1}>{primaryMeta}</Text>
          </View>
          <Text style={[styles.primaryArrow, { color: Palette.accentStrong }]}>{'>'}</Text>
        </Pressable>
      ) : null}

      <SectionTitle title={brand.ui.collectionTitle} />
      <View style={styles.collection}>
        {books.map((book) => (
          <Pressable
            key={book.slug}
            accessibilityRole="button"
            onPress={() => router.push(`/book/${book.slug}`)}
            style={({ pressed }) => [styles.bookRow, { borderColor: colors.border }, pressed && styles.pressed]}>
            <BookCover book={book} width={76} height={108} />
            <View style={styles.bookInfo}>
              <Text style={[styles.bookTitle, { color: colors.text }]} numberOfLines={2}>{book.title}</Text>
              <Text style={[styles.bookAuthor, { color: colors.textTertiary }]} numberOfLines={2}>{book.author}</Text>
              <View style={styles.bookTags}>
                <Pill tone="green">{book.language}</Pill>
                <Text style={[styles.bookMeta, { color: colors.textTertiary }]}>{getBookProgressLabel(book)}</Text>
              </View>
            </View>
            <Text style={[styles.rowArrow, { color: Palette.accent }]}>{'>'}</Text>
          </Pressable>
        ))}
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 36, gap: 18 },
  hero: { paddingTop: 6 },
  title: { fontSize: 32, lineHeight: 38 },
  primaryCard: {
    minHeight: 74,
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  primaryText: { flex: 1, gap: 3 },
  primaryTitle: { fontFamily: Fonts.serif, fontSize: 20 },
  primaryMeta: { fontSize: 12 },
  primaryArrow: { fontSize: 22 },
  collection: { gap: 10 },
  bookRow: {
    minHeight: 124,
    borderWidth: 1,
    borderRadius: 6,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  bookInfo: { flex: 1, gap: 5 },
  bookTitle: { fontFamily: Fonts.serif, fontSize: 20, lineHeight: 25 },
  bookAuthor: { fontSize: 12, lineHeight: 17 },
  bookTags: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 3 },
  bookMeta: { fontSize: 11 },
  rowArrow: { fontSize: 20, paddingHorizontal: 4 },
  note: { gap: 8 },
  pressed: { opacity: 0.72 },
});
