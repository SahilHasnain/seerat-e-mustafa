import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type GestureResponderEvent,
  type LayoutChangeEvent,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Eyebrow, Heading, Page, useAppColors } from '@/components/ui';
import { Fonts, MaxContentWidth, Palette, ReadingWidth } from '@/constants/theme';
import { brand } from '@/lib/brand';
import { getBook, getRelatedBooks, getSectionSummary, normalizeSearchText } from '@/lib/content';
import type { Book, BookBlock, BookSection, SourceRun } from '@/lib/content-types';
import {
  defaultSettings,
  getBookmarks,
  getProgress,
  getSettings,
  saveProgress,
  saveSettings,
  toggleBookmark,
  type ReaderSettings,
  type SavedBookmark,
} from '@/lib/storage';

export default function ReaderRoute() {
  const params = useLocalSearchParams<{ slug?: string; sectionNo?: string }>();
  const book = getBook(params.slug);

  if (!book) {
    return (
      <Page>
        <Eyebrow>NOT IN THIS COLLECTION</Eyebrow>
        <Heading>This book was not found.</Heading>
      </Page>
    );
  }

  return <Reader book={book} requestedSectionNo={Number(params.sectionNo) || undefined} />;
}

function emptySection(book: Book): BookSection {
  return { id: '0', number: 0, title: book.title, blocks: [], text: '' };
}

function Reader({ book, requestedSectionNo }: { book: Book; requestedSectionNo?: number }) {
  const router = useRouter();
  const colors = useAppColors();
  const insets = useSafeAreaInsets();

  const scrollRef = useRef<ScrollView>(null);
  const sectionOffsets = useRef<Record<string, number>>({});
  const progressTrackRef = useRef<View | null>(null);
  const progressWidthRef = useRef(0);
  const progressXRef = useRef(0);
  const scrollMetricsRef = useRef({ contentHeight: 0, layoutHeight: 0 });
  const seekingRef = useRef(false);
  const restoredRef = useRef(false);
  const savedProgressRef = useRef<Awaited<ReturnType<typeof getProgress>>>(null);
  const lastSaveRef = useRef(0);

  const [settings, setSettings] = useState<ReaderSettings>(defaultSettings);
  const [settingsReady, setSettingsReady] = useState(false);
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>([]);
  const [tocOpen, setTocOpen] = useState(false);
  const [tocQuery, setTocQuery] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [currentSection, setCurrentSection] = useState<BookSection>(book.sections[0] ?? emptySection(book));
  const [scrollRatio, setScrollRatio] = useState(0);
  const relatedBooks = getRelatedBooks(book);

  const rtl = book.isRtl;
  const textDirectionStyle = useMemo(
    () => ({
      writingDirection: rtl ? ('rtl' as const) : ('ltr' as const),
      textAlign: rtl ? ('right' as const) : ('left' as const),
    }),
    [rtl]
  );

  useEffect(() => {
    let active = true;
    Promise.all([getSettings(), getProgress(book.slug), getBookmarks(book.slug)]).then(([nextSettings, progress, saved]) => {
      if (!active) return;
      setSettings(nextSettings);
      savedProgressRef.current = progress;
      setBookmarks(saved);
      setSettingsReady(true);
    });
    return () => {
      active = false;
    };
  }, [book.slug]);

  const clampRatio = (value: number) => Math.min(1, Math.max(0, value));

  const handleProgressLayout = useCallback((event: LayoutChangeEvent) => {
    progressWidthRef.current = event.nativeEvent.layout.width;
    progressTrackRef.current?.measureInWindow((x) => {
      progressXRef.current = x;
    });
  }, []);

  const getSeekRatio = useCallback((event: GestureResponderEvent) => {
    const width = progressWidthRef.current;
    if (!width) return null;
    const { locationX, pageX } = event.nativeEvent;
    const relativeX = Number.isFinite(locationX) ? locationX : pageX - progressXRef.current;
    if (!Number.isFinite(relativeX)) return null;
    return clampRatio(relativeX / width);
  }, []);

  const seekToRatio = useCallback((ratio: number) => {
    const clamped = clampRatio(ratio);
    const { contentHeight, layoutHeight } = scrollMetricsRef.current;
    const maxScroll = Math.max(0, contentHeight - layoutHeight);
    setScrollRatio(clamped);
    if (maxScroll > 0) {
      scrollRef.current?.scrollTo({ y: clamped * maxScroll, animated: false });
    }
  }, []);

  const progressPanResponder = useMemo(
    () =>
      // eslint-disable-next-line react-hooks/refs
      PanResponder.create({
        onStartShouldSetPanResponder: () => true,
        onMoveShouldSetPanResponder: () => true,
        onStartShouldSetPanResponderCapture: () => true,
        onMoveShouldSetPanResponderCapture: () => true,
        onPanResponderGrant: (event) => {
          seekingRef.current = true;
          const ratio = getSeekRatio(event);
          if (ratio != null) seekToRatio(ratio);
        },
        onPanResponderMove: (event) => {
          const ratio = getSeekRatio(event);
          if (ratio != null) seekToRatio(ratio);
        },
        onPanResponderRelease: () => {
          seekingRef.current = false;
        },
        onPanResponderTerminate: () => {
          seekingRef.current = false;
        },
      }),
    [getSeekRatio, seekToRatio]
  );

  const restorePosition = useCallback(() => {
    if (!settingsReady || restoredRef.current) return;
    const { contentHeight, layoutHeight } = scrollMetricsRef.current;
    const maxScroll = Math.max(0, contentHeight - layoutHeight);
    if (maxScroll <= 0) return;

    restoredRef.current = true;
    const saved = savedProgressRef.current;
    let targetY = 0;

    const requestedOffset = requestedSectionNo != null ? sectionOffsets.current[String(requestedSectionNo)] : undefined;
    const savedOffset = saved?.sectionNo != null ? sectionOffsets.current[String(saved.sectionNo)] : undefined;

    if (requestedOffset != null) targetY = requestedOffset - 8;
    else if (savedOffset != null && (saved?.ratio ?? 0) > 0.002) targetY = savedOffset - 8;
    else if (saved?.ratio) targetY = saved.ratio * maxScroll;

    const clampedY = clampRatio(targetY / maxScroll) * maxScroll;
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, clampedY), animated: false });
      setScrollRatio(maxScroll ? clampedY / maxScroll : 0);
    });
  }, [requestedSectionNo, settingsReady]);

  const scrollToSection = useCallback((section: BookSection, animated = true) => {
    const y = sectionOffsets.current[String(section.number)];
    if (y == null) return;
    setTocOpen(false);
    requestAnimationFrame(() => {
      scrollRef.current?.scrollTo({ y: Math.max(0, y - 8), animated });
      setCurrentSection(section);
    });
  }, []);

  const handleSectionLayout = useCallback(
    (section: BookSection, y: number) => {
      sectionOffsets.current[String(section.number)] = y;
      if (requestedSectionNo === section.number) restorePosition();
    },
    [requestedSectionNo, restorePosition]
  );

  const rememberProgress = useCallback(
    (section: BookSection, ratio: number) => {
      const now = Date.now();
      if (now - lastSaveRef.current < 800) return;
      lastSaveRef.current = now;
      void saveProgress({
        slug: book.slug,
        ratio: clampRatio(ratio),
        sectionNo: section.number,
        sectionTitle: section.title,
        updatedAt: now,
      });
    },
    [book.slug]
  );

  const handleScroll = useCallback(
    (y: number, contentHeight: number, layoutHeight: number) => {
      scrollMetricsRef.current = { contentHeight, layoutHeight };
      const maxScroll = Math.max(1, contentHeight - layoutHeight);
      if (!seekingRef.current) setScrollRatio(clampRatio(y / maxScroll));

      let active = book.sections[0] ?? currentSection;
      for (const section of book.sections) {
        const offset = sectionOffsets.current[String(section.number)];
        if (offset != null && offset <= y + 120) active = section;
      }
      if (active && active.number !== currentSection.number) setCurrentSection(active);
      if (active) rememberProgress(active, y / maxScroll);
    },
    [book.sections, currentSection, rememberProgress]
  );

  const updateSettings = useCallback(
    (patch: Partial<ReaderSettings>) => {
      const next = { ...settings, ...patch };
      setSettings(next);
      void saveSettings(next);
    },
    [settings]
  );

  const changeFontSize = (delta: number) => {
    updateSettings({ fontSize: Math.min(26, Math.max(15, settings.fontSize + delta)) });
  };

  const changeLineSpacing = (delta: number) => {
    const next = Math.round((settings.lineSpacing + delta) * 10) / 10;
    updateSettings({ lineSpacing: Math.min(2.2, Math.max(1.6, next)) });
  };

  const isSaved = bookmarks.some((item) => item.id === `${book.slug}:${currentSection.number}`);
  const handleBookmark = async () => {
    const next = await toggleBookmark({
      id: `${book.slug}:${currentSection.number}`,
      slug: book.slug,
      bookTitle: book.title,
      sectionNo: currentSection.number,
      sectionTitle: currentSection.title,
      preview: getSectionSummary(currentSection, 140),
      ratio: scrollRatio,
      createdAt: Date.now(),
    });
    setBookmarks(next.filter((item) => item.slug === book.slug));
  };

  const filteredSections = useMemo(() => {
    const needle = normalizeSearchText(tocQuery);
    if (!needle) return book.sections;
    return book.sections.filter((section) =>
      normalizeSearchText(`${section.number} ${section.title}`).includes(needle)
    );
  }, [book.sections, tocQuery]);

  useEffect(() => {
    restorePosition();
  }, [restorePosition]);

  return (
    <SafeAreaView edges={['top']} style={[styles.safe, { backgroundColor: colors.background }]}>
      <View style={[styles.topBar, { borderBottomColor: colors.border, backgroundColor: colors.background }]}>
        <View style={[styles.topInner, { maxWidth: MaxContentWidth }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={({ pressed }) => [styles.iconButton, pressed && styles.pressed]}>
            <SymbolView name={{ ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' }} size={20} tintColor={colors.text} />
          </Pressable>
          <View style={[styles.topTitle, rtl && styles.rowReverse]}>
            <Text style={[styles.topBook, { color: colors.textTertiary }]} numberOfLines={1}>{book.title.toUpperCase()}</Text>
            <Text style={[styles.topSection, { color: colors.text, ...textDirectionStyle }]} numberOfLines={1}>
              {currentSection.title}
            </Text>
          </View>
          {relatedBooks.length > 1 ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Choose language"
              onPress={() => setLanguageOpen(true)}
              style={({ pressed }) => [styles.languageButton, { borderColor: colors.border }, pressed && styles.pressed]}>
              <Text style={[styles.languageButtonText, { color: colors.text }]}>{book.language}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.content, { paddingBottom: 120 + insets.bottom }]}
        onLayout={(event) => {
          scrollMetricsRef.current.layoutHeight = event.nativeEvent.layout.height;
        }}
        onContentSizeChange={(_, contentHeight) => {
          scrollMetricsRef.current.contentHeight = contentHeight;
          restorePosition();
        }}
        onScroll={(event) => {
          const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
          handleScroll(contentOffset.y, contentSize.height, layoutMeasurement.height);
        }}
        scrollEventThrottle={32}>
        <View style={styles.article}>
           <Eyebrow>SEERAT LIBRARY</Eyebrow>
          <Text style={[styles.title, { color: colors.text, ...textDirectionStyle }]}>{book.title}</Text>
          <Text style={[styles.byline, { color: colors.textTertiary, ...textDirectionStyle }]}>
            {book.author} · {book.language}
          </Text>
          <Text style={[styles.hint, { color: colors.textTertiary, ...textDirectionStyle }]}>
            Read continuously. Use Contents or the progress bar to move anywhere.
          </Text>

          {book.sections.map((section) => (
            <View
              key={section.id}
              onLayout={(event) => handleSectionLayout(section, event.nativeEvent.layout.y)}
              style={styles.sectionBlock}>
              <View style={[styles.sectionDivider, { backgroundColor: colors.border }]}>
                <View style={[styles.sectionDividerAccent, { backgroundColor: Palette.accent }]} />
              </View>
              <View style={[styles.sectionHeading, rtl && styles.rowReverse]}>
                <Text style={[styles.sectionNumber, { color: Palette.accentStrong }]}>
                  {rtl ? `${section.number} / ${book.sectionCount}` : `${section.number} OF ${book.sectionCount}`}
                </Text>
                <Text style={[styles.sectionTitle, { color: colors.text, ...textDirectionStyle }]}>{section.title}</Text>
              </View>
              {section.blocks.map((block) => (
                <BlockView key={block.id} block={block} settings={settings} rtl={rtl} />
              ))}
            </View>
          ))}

          <Text style={[styles.endMark, { color: colors.textTertiary }]}>End of this {brand.ui.editionLabel}</Text>
        </View>
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          { borderTopColor: colors.border, backgroundColor: colors.background, paddingBottom: Math.max(8, insets.bottom) },
        ]}>
        <View
          ref={progressTrackRef}
          accessibilityRole="adjustable"
          accessibilityLabel="Reading progress"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(scrollRatio * 100) }}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(scrollRatio * 100)}
          hitSlop={{ top: 8, bottom: 8, left: 0, right: 0 }}
          onLayout={handleProgressLayout}
          {...progressPanResponder.panHandlers}
          style={styles.progressHit}>
          <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
            <View style={[styles.progressFill, { width: `${Math.round(scrollRatio * 100)}%` }]} />
          </View>
          <View
            style={[
              styles.progressThumb,
              { left: `${Math.round(scrollRatio * 100)}%`, backgroundColor: Palette.accent, borderColor: colors.backgroundElement },
            ]}
          />
        </View>

        <View style={[styles.bottomInner, { maxWidth: MaxContentWidth }]}>
          <View style={styles.fontControls}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Decrease text size"
              onPress={() => changeFontSize(-1)}
              style={({ pressed }) => [styles.fontButton, { borderColor: colors.border }, pressed && styles.pressed]}>
              <Text style={[styles.fontButtonText, { color: colors.text }]}>A-</Text>
            </Pressable>
            <Text style={[styles.fontValue, { color: colors.textSecondary }]}>{settings.fontSize}</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Increase text size"
              onPress={() => changeFontSize(1)}
              style={({ pressed }) => [styles.fontButton, { borderColor: colors.border }, pressed && styles.pressed]}>
              <Text style={[styles.fontButtonText, { color: colors.text }]}>A+</Text>
            </Pressable>
          </View>

          <View style={styles.bottomActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={isSaved ? 'Remove bookmark' : 'Save this place'}
              onPress={handleBookmark}
              style={({ pressed }) => [
                styles.roundButton,
                { borderColor: colors.border, backgroundColor: isSaved ? Palette.accentSoft : colors.backgroundElement },
                pressed && styles.pressed,
              ]}>
              <SymbolView
                name={{
                  ios: isSaved ? 'bookmark.fill' : 'bookmark',
                  android: isSaved ? 'bookmark_added' : 'bookmark_add',
                  web: isSaved ? 'bookmark_added' : 'bookmark_add',
                }}
                size={17}
                tintColor={isSaved ? Palette.accentStrong : colors.textSecondary}
              />
            </Pressable>

            <View style={styles.settingsAnchor}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Reader settings"
                onPress={() => setSettingsOpen((open) => !open)}
                style={({ pressed }) => [
                  styles.roundButton,
                  {
                    borderColor: settingsOpen ? Palette.accent : colors.border,
                    backgroundColor: settingsOpen ? Palette.accentSoft : colors.backgroundElement,
                  },
                  pressed && styles.pressed,
                ]}>
                <Text style={[styles.settingsText, { color: colors.textSecondary }]}>Aa</Text>
              </Pressable>

              {settingsOpen ? (
                <View
                  accessibilityLabel="Line spacing settings"
                  style={[
                    styles.settingsPopover,
                    { backgroundColor: colors.backgroundElement, borderColor: colors.border },
                  ]}>
                  <Eyebrow>LINE SPACING</Eyebrow>
                  <View style={styles.settingRow}>
                    <Text style={[styles.settingLabel, { color: colors.text }]}>Line spacing</Text>
                    <View style={styles.stepper}>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Reduce line spacing"
                        onPress={() => changeLineSpacing(-0.1)}
                        style={styles.stepperButton}>
                        <Text style={styles.stepperText}>−</Text>
                      </Pressable>
                      <Text style={[styles.stepperValue, { color: colors.textSecondary }]}>
                        {settings.lineSpacing.toFixed(1)}
                      </Text>
                      <Pressable
                        accessibilityRole="button"
                        accessibilityLabel="Increase line spacing"
                        onPress={() => changeLineSpacing(0.1)}
                        style={styles.stepperButton}>
                        <Text style={styles.stepperText}>+</Text>
                      </Pressable>
                    </View>
                  </View>
                </View>
              ) : null}
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Open contents"
              onPress={() => {
                setSettingsOpen(false);
                setTocOpen(true);
              }}
              style={({ pressed }) => [styles.contentsButton, { backgroundColor: Palette.accent }, pressed && styles.pressed]}>
              <SymbolView name={{ ios: 'list.bullet', android: 'list', web: 'list' }} size={16} tintColor={Palette.white} />
              <Text style={styles.contentsButtonText}>Contents</Text>
            </Pressable>
          </View>
        </View>
      </View>

      <Modal visible={tocOpen} transparent animationType="slide" onRequestClose={() => setTocOpen(false)}>
        <View style={styles.sheetWrap}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close contents" style={styles.sheetBackdrop} onPress={() => setTocOpen(false)} />
          <View
            style={[
              styles.sheet,
              { backgroundColor: colors.background, borderColor: colors.border, paddingBottom: Math.max(16, insets.bottom) },
            ]}>
            <View style={styles.sheetHandleWrap}><View style={[styles.sheetHandle, { backgroundColor: colors.border }]} /></View>
            <View style={[styles.sheetHeader, rtl && styles.rowReverse]}>
              <View>
                <Eyebrow>CONTENTS</Eyebrow>
                <Heading style={styles.sheetTitle}>Jump to a topic</Heading>
              </View>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close contents"
                onPress={() => setTocOpen(false)}
                style={({ pressed }) => [styles.closeButton, pressed && styles.pressed]}>
                <Text style={[styles.closeText, { color: colors.textSecondary }]}>Close</Text>
              </Pressable>
            </View>
            <View style={[styles.sheetSearch, { backgroundColor: colors.backgroundElement, borderColor: colors.border }]}>
              <TextInput
                value={tocQuery}
                onChangeText={setTocQuery}
                placeholder="Search topics"
                placeholderTextColor={colors.textTertiary}
                style={{ minHeight: 42, fontSize: 14, color: colors.text }}
              />
            </View>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetList}>
              {filteredSections.map((section) => {
                const active = section.number === currentSection.number;
                return (
                  <Pressable
                    key={section.id}
                    accessibilityRole="button"
                    onPress={() => scrollToSection(section)}
                    style={({ pressed }) => [
                      styles.sheetRow,
                      rtl && styles.rowReverse,
                      {
                        borderColor: active ? Palette.accentSoft : colors.border,
                        backgroundColor: active ? Palette.accentSoft : colors.backgroundElement,
                      },
                      pressed && styles.pressed,
                    ]}>
                    <Text style={[styles.sheetNumber, { color: Palette.accentStrong }]}>{String(section.number).padStart(2, '0')}</Text>
                    <Text style={[styles.sheetRowTitle, { color: colors.text, ...textDirectionStyle }]} numberOfLines={2}>
                      {section.title}
                    </Text>
                    {active ? <Text style={[styles.current, { color: Palette.accentStrong }]}>Current</Text> : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>

      <Modal visible={languageOpen} transparent animationType="fade" onRequestClose={() => setLanguageOpen(false)}>
        <Pressable style={styles.languageBackdrop} onPress={() => setLanguageOpen(false)}>
          <Pressable
            style={[styles.languageSheet, { backgroundColor: colors.background, borderColor: colors.border }]}
            onPress={(event) => event.stopPropagation()}>
            <Eyebrow>LANGUAGE</Eyebrow>
            <Heading style={styles.languageTitle}>Choose edition</Heading>
            {relatedBooks.map((candidate) => {
              const active = candidate.slug === book.slug;
              return (
                <Pressable
                  key={candidate.slug}
                  accessibilityRole="button"
                  onPress={() => {
                    setLanguageOpen(false);
                    if (!active) {
                      router.replace({
                        pathname: '/book/[slug]',
                        params: { slug: candidate.slug, sectionNo: String(currentSection.number) },
                      });
                    }
                  }}
                  style={[
                    styles.languageRow,
                    { borderColor: active ? Palette.accentSoft : colors.border, backgroundColor: active ? Palette.accentSoft : colors.backgroundElement },
                  ]}>
                  <View style={styles.languageCopy}>
                    <Text style={[styles.languageName, { color: colors.text }]}>{candidate.language}</Text>
                    <Text style={[styles.languageBook, { color: colors.textSecondary }]} numberOfLines={1}>{candidate.title}</Text>
                  </View>
                  {active ? <Text style={[styles.current, { color: Palette.accentStrong }]}>Current</Text> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

    </SafeAreaView>
  );
}

function BlockView({ block, settings, rtl }: { block: BookBlock; settings: ReaderSettings; rtl: boolean }) {
  const colors = useAppColors();
  const directionStyle: { writingDirection: 'rtl' | 'ltr'; textAlign: 'right' | 'left' } = {
    writingDirection: rtl ? 'rtl' : 'ltr',
    textAlign: rtl ? 'right' : 'left',
  };

  if (block.type === 'heading') {
    return (
      <Text style={[styles.blockHeading, { color: colors.text, ...directionStyle }]}>
        {block.text}
      </Text>
    );
  }

  if (block.runs?.length) {
    return (
      <Text
        style={[
          styles.bodyText,
          { color: colors.text, fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * settings.lineSpacing), ...directionStyle },
        ]}>
        {block.runs.map((run: SourceRun, index) => (
          <Text key={index} style={[run.bold && styles.bold, run.italic && styles.italic, run.link && styles.link]}>
            {run.text}
          </Text>
        ))}
      </Text>
    );
  }

  return (
    <Text
      style={[
        styles.bodyText,
        { color: colors.text, fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * settings.lineSpacing), ...directionStyle },
      ]}>
      {block.type === 'list' ? `• ${block.text}` : block.text}
    </Text>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  topBar: { borderBottomWidth: 1 },
  topInner: {
    width: '100%',
    alignSelf: 'center',
    minHeight: 62,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  iconButton: { width: 38, height: 38, alignItems: 'center', justifyContent: 'center' },
  topTitle: { flex: 1, gap: 2 },
  topBook: { fontSize: 10, fontWeight: '700', letterSpacing: 1.2 },
  topSection: { fontFamily: Fonts.serif, fontSize: 17 },
  languageButton: { maxWidth: 96, borderWidth: 1, borderRadius: 6, paddingHorizontal: 8, paddingVertical: 7 },
  languageButtonText: { fontSize: 11, fontWeight: '700' },
  content: { width: '100%', maxWidth: MaxContentWidth, alignSelf: 'center', paddingHorizontal: 20, paddingTop: 20 },
  article: { width: '100%', maxWidth: ReadingWidth, alignSelf: 'center' },
  title: { fontFamily: Fonts.serif, fontSize: 42, lineHeight: 50, fontWeight: '400', marginTop: 8, marginBottom: 10 },
  byline: { fontSize: 13, lineHeight: 20, marginBottom: 18 },
  hint: { fontSize: 13, lineHeight: 21, marginBottom: 8 },
  sectionBlock: { paddingTop: 6 },
  sectionDivider: { height: 1, marginTop: 22, marginBottom: 22, overflow: 'visible' },
  sectionDividerAccent: { width: 72, height: 3, marginTop: -1 },
  sectionHeading: { gap: 12, marginBottom: 16 },
  sectionNumber: { fontSize: 10, fontWeight: '700', letterSpacing: 1.4, paddingTop: 6 },
  sectionTitle: { flex: 1, fontFamily: Fonts.serif, fontSize: 28, lineHeight: 36 },
  bodyText: { fontFamily: Fonts.serif, marginBottom: 14 },
  blockHeading: { fontFamily: Fonts.serif, fontSize: 18, lineHeight: 27, fontWeight: '700', marginTop: 10, marginBottom: 10 },
  bold: { fontWeight: '700' },
  italic: { fontStyle: 'italic' },
  link: { color: Palette.accentStrong, textDecorationLine: 'underline' },
  endMark: { marginTop: 30, marginBottom: 18, fontSize: 13, fontStyle: 'italic', textAlign: 'center' },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, borderTopWidth: 1, zIndex: 10 },
  progressHit: { height: 18, justifyContent: 'center' },
  progressTrack: { width: '100%', height: 4, borderRadius: 2, overflow: 'hidden' },
  progressFill: { height: '100%', backgroundColor: Palette.accent },
  progressThumb: { position: 'absolute', top: 3, width: 12, height: 12, marginLeft: -6, borderRadius: 6, borderWidth: 2 },
  bottomInner: {
    width: '100%',
    alignSelf: 'center',
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 4,
  },
  fontControls: { flexDirection: 'row', alignItems: 'center', gap: 6, flexShrink: 1 },
  bottomActions: { flexDirection: 'row', alignItems: 'center', gap: 8, flexShrink: 0 },
  fontButton: { width: 36, height: 34, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  fontButtonText: { fontSize: 12, fontWeight: '700' },
  fontValue: { minWidth: 20, textAlign: 'center', fontSize: 11, fontWeight: '700' },
  roundButton: { width: 40, height: 40, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  settingsAnchor: { position: 'relative' },
  settingsPopover: {
    position: 'absolute',
    left: -110,
    bottom: 50,
    width: 260,
    borderRadius: 8,
    borderWidth: 1,
    padding: 14,
    gap: 12,
    zIndex: 20,
    shadowColor: '#28251E',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.16,
    shadowRadius: 12,
    elevation: 6,
  },
  settingsText: { fontFamily: Fonts.serif, fontSize: 16, fontWeight: '700' },
  contentsButton: { minHeight: 40, paddingHorizontal: 13, borderRadius: 6, flexDirection: 'row', alignItems: 'center', gap: 7 },
  contentsButtonText: { color: Palette.white, fontSize: 12, fontWeight: '700' },
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  sheetBackdrop: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(40,37,30,0.3)' },
  sheet: { maxHeight: '84%', borderTopLeftRadius: 16, borderTopRightRadius: 16, borderWidth: 1, borderBottomWidth: 0 },
  sheetHandleWrap: { alignItems: 'center', paddingTop: 10, paddingBottom: 2 },
  sheetHandle: { width: 42, height: 4, borderRadius: 999 },
  sheetHeader: { paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  sheetTitle: { fontSize: 27, lineHeight: 33, marginTop: 4 },
  closeButton: { paddingVertical: 8, paddingHorizontal: 4 },
  closeText: { fontSize: 13, fontWeight: '700' },
  sheetSearch: { marginHorizontal: 20, borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, justifyContent: 'center' },
  sheetList: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 12, gap: 8 },
  languageBackdrop: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(40,37,30,0.3)' },
  languageSheet: { width: '100%', maxWidth: 520, alignSelf: 'center', borderWidth: 1, borderRadius: 10, padding: 18, gap: 10 },
  languageTitle: { fontSize: 27, lineHeight: 33, marginTop: 0, marginBottom: 4 },
  languageRow: { minHeight: 56, borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  languageCopy: { flex: 1, gap: 3 },
  languageName: { fontSize: 15, fontWeight: '700' },
  languageBook: { fontSize: 12 },
  sheetRow: { minHeight: 54, borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, paddingVertical: 10, flexDirection: 'row', alignItems: 'center', gap: 12 },
  sheetNumber: { minWidth: 28, fontSize: 11, fontWeight: '700' },
  sheetRowTitle: { flex: 1, fontFamily: Fonts.serif, fontSize: 14, lineHeight: 20 },
  current: { fontSize: 10, fontWeight: '700', textTransform: 'uppercase' },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  settingLabel: { fontSize: 14, fontWeight: '600' },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  stepperButton: { width: 34, height: 34, borderRadius: 6, borderWidth: 1, borderColor: Palette.accentSoft, alignItems: 'center', justifyContent: 'center' },
  stepperText: { fontSize: 18, color: Palette.accentStrong },
  stepperValue: { minWidth: 34, textAlign: 'center', fontSize: 13, fontWeight: '700' },
  rowReverse: { flexDirection: 'row-reverse' },
  pressed: { opacity: 0.72 },
});
