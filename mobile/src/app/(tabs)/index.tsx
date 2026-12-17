import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import AppHeader from '@/components/app-header';
import BookCover from '@/components/book-cover';
import { AppButton, BodyText, Card, Eyebrow, Heading, Pill, SectionTitle, useAppColors } from '@/components/ui';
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

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={[styles.content, { maxWidth: MaxContentWidth }]}>
      <AppHeader />

      <View style={styles.hero}>
        <Eyebrow>{brand.ui.homeEyebrow}</Eyebrow>
        <Heading style={styles.title}>{brand.ui.homeTitle}</Heading>
        <BodyText style={styles.lead}>{brand.ui.homeDescription}</BodyText>
      </View>

      {books.length === 0 ? (
        <Card style={styles.note}>
          <BodyText>{brand.ui.emptyLibrary}</BodyText>
        </Card>
      ) : null}

      {canContinue && lastBook ? (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(`/book/${lastBook.slug}`)}
          style={({ pressed }) => [
            styles.resumeCard,
            { backgroundColor: colors.backgroundElement, borderColor: Palette.accentSoft },
            pressed && styles.pressed,
          ]}>
          <View style={styles.resumeText}>
            <Eyebrow>CONTINUE READING</Eyebrow>
            <Text style={[styles.resumeTitle, { color: colors.text }]} numberOfLines={1}>{lastRead?.title}</Text>
            <Text style={[styles.resumeMeta, { color: colors.textTertiary }]}>
              {lastBook.title} · {Math.round((lastRead?.ratio ?? 0) * 100)}%
            </Text>
          </View>
          <Text style={{ color: Palette.accentStrong, fontSize: 22 }}>→</Text>
        </Pressable>
      ) : null}

      {featured ? (
        <Card style={styles.feature}>
          <View style={styles.featureArt}>
            <View style={[styles.featureGlow, { backgroundColor: Palette.accentSoft }]} />
            <BookCover book={featured} width={126} height={178} />
          </View>
          <View style={styles.featureCopy}>
            <Eyebrow>FEATURED {brand.ui.editionLabel.toUpperCase()}</Eyebrow>
            <Heading style={styles.featureTitle}>{featured.title}</Heading>
            <Text style={[styles.featureAuthor, { color: colors.textTertiary }]}>{featured.author}</Text>
            <BodyText style={styles.featureDescription}>{featured.description}</BodyText>
            <AppButton
              style={styles.featureButton}
              onPress={() => router.push(`/book/${featured.slug}`)}
              accessibilityLabel={`Read ${featured.title}`}>
              {canContinue && lastBook?.slug === featured.slug ? 'Continue reading' : 'Start reading'} →
            </AppButton>
          </View>
        </Card>
      ) : null}

      <SectionTitle
        title={brand.ui.collectionTitle}
        action={
          <Text style={[styles.count, { color: colors.textTertiary }]}>
            {books.length} {books.length === 1 ? brand.ui.editionLabel : brand.ui.editionsLabel}
          </Text>
        }
      />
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
            <Text style={[styles.rowArrow, { color: Palette.accent }]}>→</Text>
          </Pressable>
        ))}
      </View>

      <Card style={styles.note}>
        <Eyebrow>{brand.ui.readYourWayEyebrow}</Eyebrow>
        <BodyText>{brand.ui.readYourWayDescription}</BodyText>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 36, gap: 22 },
  hero: { gap: 10, paddingTop: 12 },
  title: { fontSize: 42, lineHeight: 48 },
  lead: { maxWidth: 560 },
  resumeCard: {
    minHeight: 74,
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  resumeText: { flex: 1, gap: 3 },
  resumeTitle: { fontFamily: Fonts.serif, fontSize: 20 },
  resumeMeta: { fontSize: 12 },
  feature: { padding: 0, overflow: 'hidden', flexDirection: 'row' },
  featureArt: { width: 168, alignItems: 'center', justifyContent: 'center', backgroundColor: '#F2ECDF', paddingVertical: 24 },
  featureGlow: { position: 'absolute', width: 130, height: 130, borderRadius: 65, opacity: 0.7 },
  featureCopy: { flex: 1, padding: 20, gap: 8 },
  featureTitle: { fontSize: 28, lineHeight: 34 },
  featureAuthor: { fontSize: 12 },
  featureDescription: { fontSize: 13, lineHeight: 21 },
  featureButton: { alignSelf: 'flex-start', minHeight: 42, paddingHorizontal: 16, marginTop: 4 },
  count: { fontSize: 12, fontWeight: '600' },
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
