import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import AppHeader from '@/components/app-header';
import BookCover from '@/components/book-cover';
import { BodyText, Card, Eyebrow, Heading, Pill, useAppColors } from '@/components/ui';
import { Fonts } from '@/constants/theme';
import { brand } from '@/lib/brand';
import { books, getBookProgressLabel, getLanguages, normalizeSearchText } from '@/lib/content';

export default function LibraryScreen() {
  const router = useRouter();
  const colors = useAppColors();
  const [query, setQuery] = useState('');
  const [language, setLanguage] = useState('All');
  const languages = useMemo(() => ['All', ...getLanguages()], []);

  const filtered = useMemo(() => {
    const needle = normalizeSearchText(query);
    return books.filter((book) => {
      const languageMatch = language === 'All' || book.language === language;
      const searchMatch = !needle || normalizeSearchText(`${book.title} ${book.author ?? ''} ${book.description}`).includes(needle);
      return languageMatch && searchMatch;
    });
  }, [query, language]);

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <AppHeader />
      <View style={styles.intro}>
        <Eyebrow>{brand.ui.libraryEyebrow}</Eyebrow>
        <Heading style={styles.title}>{brand.ui.libraryTitle}</Heading>
        <BodyText>{brand.ui.libraryDescription}</BodyText>
      </View>

      <View style={[styles.searchBox, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder="Search books or authors"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { color: colors.text }]}
          returnKeyType="search"
        />
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        {languages.map((item) => {
          const active = item === language;
          return (
            <Pressable
              key={item}
              accessibilityRole="button"
              onPress={() => setLanguage(item)}
              style={({ pressed }) => [
                styles.filter,
                {
                  backgroundColor: active ? colors.text : colors.backgroundElement,
                  borderColor: active ? colors.text : colors.border,
                },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.filterText, { color: active ? colors.background : colors.textSecondary }]}>{item}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      <Text style={[styles.count, { color: colors.textTertiary }]}>
        {filtered.length} {filtered.length === 1 ? brand.ui.editionLabel : brand.ui.editionsLabel}
      </Text>

      {filtered.map((book) => (
        <Pressable
          key={book.slug}
          accessibilityRole="button"
          onPress={() => router.push(`/book/${book.slug}`)}
          style={({ pressed }) => [styles.bookCard, { backgroundColor: colors.backgroundElement, borderColor: colors.border }, pressed && styles.pressed]}>
          <BookCover book={book} width={88} height={124} />
          <View style={styles.bookMain}>
            <Text style={[styles.bookTitle, { color: colors.text }]} numberOfLines={2}>{book.title}</Text>
            <Text style={[styles.author, { color: colors.textTertiary }]} numberOfLines={2}>{book.author}</Text>
            <BodyText style={styles.description} numberOfLines={3}>{book.description}</BodyText>
            <View style={styles.tags}>
              <Pill tone="green">{book.language}</Pill>
              <Text style={[styles.meta, { color: colors.textTertiary }]}>{getBookProgressLabel(book)}</Text>
            </View>
          </View>
        </Pressable>
      ))}

      {filtered.length === 0 ? (
        <Card style={styles.empty}>
          <BodyText>{brand.ui.emptyLibrary}</BodyText>
        </Card>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 800, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 32, gap: 16 },
  intro: { gap: 8, paddingTop: 8 },
  title: { fontSize: 38, lineHeight: 44 },
  searchBox: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 14 },
  input: { minHeight: 50, fontSize: 15 },
  filters: { gap: 8, paddingVertical: 2 },
  filter: { minHeight: 36, paddingHorizontal: 14, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  filterText: { fontSize: 12, fontWeight: '700' },
  count: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  bookCard: { borderWidth: 1, borderRadius: 6, padding: 14, flexDirection: 'row', gap: 14 },
  bookMain: { flex: 1, gap: 5 },
  bookTitle: { fontFamily: Fonts.serif, fontSize: 21, lineHeight: 27 },
  author: { fontSize: 12 },
  description: { fontSize: 13, lineHeight: 20 },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 3 },
  meta: { fontSize: 11 },
  empty: { padding: 20, alignItems: 'center' },
  pressed: { opacity: 0.72 },
});
