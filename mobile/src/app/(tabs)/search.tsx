import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import AppHeader from '@/components/app-header';
import { BodyText, Card, Eyebrow, Heading, useAppColors } from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import { brand } from '@/lib/brand';
import { books, searchBooks } from '@/lib/content';

const ALL_BOOKS = 'all';

export default function SearchScreen() {
  const router = useRouter();
  const colors = useAppColors();
  const [query, setQuery] = useState('');
  const [bookSlug, setBookSlug] = useState(ALL_BOOKS);
  const [filterOpen, setFilterOpen] = useState(false);
  const results = useMemo(
    () => searchBooks(query, bookSlug === ALL_BOOKS ? undefined : bookSlug),
    [bookSlug, query]
  );
  const selectedBook = books.find((book) => book.slug === bookSlug);
  const filterLabel = selectedBook?.title ?? 'All books';
  const inputRef = useRef<TextInput>(null);

  useFocusEffect(
    useCallback(() => {
      const timer = setTimeout(() => inputRef.current?.focus(), 0);
      return () => clearTimeout(timer);
    }, [])
  );

  return (
    <ScrollView style={{ backgroundColor: colors.background }} contentContainerStyle={styles.content}>
      <AppHeader showSearch={false} />
      <View style={styles.intro}>
        <Eyebrow>{brand.ui.searchEyebrow}</Eyebrow>
        <Heading style={styles.title}>{brand.ui.searchTitle}</Heading>
        <BodyText>{brand.ui.searchDescription}</BodyText>
      </View>

      <View style={[styles.searchBox, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
        <TextInput
          ref={inputRef}
          value={query}
          onChangeText={setQuery}
          placeholder="Search a word or phrase"
          placeholderTextColor={colors.textTertiary}
          style={[styles.input, { color: colors.text }]}
          returnKeyType="search"
        />
      </View>

      <View style={styles.filterBlock}>
        <Eyebrow>FILTER BY BOOK</Eyebrow>
        <View style={styles.filterAnchor}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Book filter: ${filterLabel}`}
            onPress={() => setFilterOpen((open) => !open)}
            style={({ pressed }) => [
              styles.filterButton,
              { backgroundColor: colors.backgroundElement, borderColor: filterOpen ? Palette.accent : colors.border },
              pressed && styles.pressed,
            ]}>
            <Text style={[styles.filterButtonText, { color: colors.text }]} numberOfLines={1}>{filterLabel}</Text>
            <Text style={[styles.filterChevron, { color: colors.textSecondary }]}>{filterOpen ? '⌃' : '⌄'}</Text>
          </Pressable>

          {filterOpen ? (
            <View
              accessibilityLabel="Book filter options"
              style={[styles.filterMenu, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.filterMenuList}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Search all books"
                  onPress={() => {
                    setBookSlug(ALL_BOOKS);
                    setFilterOpen(false);
                  }}
                  style={({ pressed }) => [styles.filterOption, pressed && styles.pressed]}>
                  <Text style={[styles.filterOptionText, { color: colors.text }]}>All books</Text>
                  {bookSlug === ALL_BOOKS ? <Text style={styles.filterCheck}>✓</Text> : null}
                </Pressable>
                {books.map((book) => {
                  const active = book.slug === bookSlug;
                  return (
                    <Pressable
                      key={book.slug}
                      accessibilityRole="button"
                      accessibilityLabel={`Search in ${book.title}`}
                      onPress={() => {
                        setBookSlug(book.slug);
                        setFilterOpen(false);
                      }}
                      style={({ pressed }) => [styles.filterOption, pressed && styles.pressed]}>
                      <Text style={[styles.filterOptionText, { color: colors.text }]} numberOfLines={2}>{book.title}</Text>
                      {active ? <Text style={styles.filterCheck}>✓</Text> : null}
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
        </View>
      </View>

      {query.trim() ? (
        <View style={styles.results}>
          <View style={styles.resultSummary}>
            <Text style={[styles.count, { color: colors.textTertiary }]}>
              {results.length ? `${results.length} ${results.length === 1 ? 'result' : 'results'}` : 'No matches found'}
            </Text>
          </View>
          {results.map((result) => (
            <Pressable
              key={result.key}
              accessibilityRole="button"
              onPress={() => router.push(`/book/${result.book.slug}?sectionNo=${result.section.number}`)}
              style={({ pressed }) => [
                styles.result,
                { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                pressed && styles.pressed,
              ]}>
              <Text style={[styles.book, { color: Palette.accentStrong }]} numberOfLines={1}>{result.book.title}</Text>
              <Text style={[styles.resultTitle, { color: colors.text }]} numberOfLines={2}>{result.section.title}</Text>
              <BodyText style={styles.snippet} numberOfLines={3}>{result.snippet}</BodyText>
              <Text style={[styles.open, { color: Palette.accentStrong }]}>Open in reader {'>'}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <Card style={styles.hint}>
          <Eyebrow>SUGGESTIONS</Eyebrow>
          <BodyText>
            {brand.ui.searchSuggestions.length > 0
              ? `Try ${brand.ui.searchSuggestions.map((item) => `“${item}”`).join(', ')}.`
              : brand.ui.emptyLibrary}
          </BodyText>
        </Card>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 800, alignSelf: 'center', paddingHorizontal: 20, paddingBottom: 32, gap: 16 },
  intro: { gap: 8, paddingTop: 8 },
  title: { fontSize: 38, lineHeight: 44 },
  searchBox: { borderWidth: 1, borderRadius: 6, paddingHorizontal: 14 },
  input: { minHeight: 50, fontSize: 15 },
  filterBlock: { gap: 8, position: 'relative', zIndex: 100 },
  filterAnchor: { position: 'relative', zIndex: 200 },
  filterButton: {
    minHeight: 46,
    borderRadius: 6,
    borderWidth: 1,
    paddingHorizontal: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  filterButtonText: { flex: 1, fontSize: 14, fontWeight: '600' },
  filterChevron: { fontSize: 18, fontWeight: '700' },
  filterMenu: {
    position: 'absolute',
    top: 52,
    left: 0,
    right: 0,
    maxHeight: 280,
    borderRadius: 6,
    borderWidth: 1,
    zIndex: 300,
    shadowColor: '#28251E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 6,
  },
  filterMenuList: { paddingVertical: 6 },
  filterOption: { minHeight: 44, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  filterOptionText: { flex: 1, fontSize: 13, fontWeight: '600' },
  filterCheck: { color: Palette.accentStrong, fontSize: 15, fontWeight: '700' },
  resultSummary: { gap: 8, marginBottom: 2 },
  results: { gap: 10 },
  count: { fontSize: 11, fontWeight: '700', letterSpacing: 0.5, textTransform: 'uppercase' },
  result: { borderWidth: 1, borderRadius: 6, padding: 16, gap: 7 },
  book: { fontSize: 11, fontWeight: '700', letterSpacing: 0.4, textTransform: 'uppercase' },
  resultTitle: { fontFamily: Fonts.serif, fontSize: 21, lineHeight: 27 },
  snippet: { fontSize: 13, lineHeight: 21 },
  open: { fontSize: 12, fontWeight: '700', marginTop: 2 },
  hint: { gap: 8, padding: 20 },
  pressed: { opacity: 0.72 },
});
