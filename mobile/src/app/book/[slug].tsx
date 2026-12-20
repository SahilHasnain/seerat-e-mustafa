import { useLocalSearchParams, useRouter } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FlatList,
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

const READER_WINDOW_SIZE = 6;
const LOAD_THRESHOLD = 600;

type ReaderItem = {
  key: string;
  section: BookSection;
  blocks: BookBlock[];
  chunkIndex: number;
  chunkCount: number;
  charCount: number;
};

function chunkBlocks(blocks: readonly BookBlock[]): BookBlock[][] {
  if (!blocks.length) return [[]];
  const chunks: BookBlock[][] = [];
  let current: BookBlock[] = [];
  let chars = 0;

  for (const block of blocks) {
    const length = block.text?.length ?? 0;
    if (current.length && (current.length >= 8 || chars + length > 3000)) {
      chunks.push(current);
      current = [];
      chars = 0;
    }
    current.push(block);
    chars += length;
  }

  if (current.length) chunks.push(current);
  return chunks;
}

function Reader({ book, requestedSectionNo }: { book: Book; requestedSectionNo?: number }) {
  const router = useRouter();
  const colors = useAppColors();
  const insets = useSafeAreaInsets();

  const scrollRef = useRef<ScrollView>(null);
  const progressTrackRef = useRef<View | null>(null);
  const progressWidthRef = useRef(0);
  const progressXRef = useRef(0);
  const scrollMetricsRef = useRef({ y: 0, contentHeight: 0, layoutHeight: 0 });
  const loadingRef = useRef(false);
  const seekingRef = useRef(false);
  const savedProgressRef = useRef<Awaited<ReturnType<typeof getProgress>>>(null);
  const lastSaveRef = useRef(0);
  const itemHeightsRef = useRef(new Map<number, number>());
  const itemTopsRef = useRef(new Map<number, number>());
  const prependRef = useRef<{ start: number; end: number; previousY: number; received: Set<number> } | null>(null);
  const resetRef = useRef<number | null>(null);

  const [settings, setSettings] = useState<ReaderSettings>(defaultSettings);
  const [settingsReady, setSettingsReady] = useState(false);
  const [ready, setReady] = useState(false);
  const [windowStart, setWindowStart] = useState(0);
  const [windowEnd, setWindowEnd] = useState(READER_WINDOW_SIZE);
  const [listVisible, setListVisible] = useState(true);
  const [bookmarks, setBookmarks] = useState<SavedBookmark[]>([]);
  const [tocOpen, setTocOpen] = useState(false);
  const [tocQuery, setTocQuery] = useState('');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [languageOpen, setLanguageOpen] = useState(false);
  const [currentSection, setCurrentSection] = useState<BookSection>(book.sections[0] ?? emptySection(book));
  const [scrollRatio, setScrollRatio] = useState(0);
  const currentSectionRef = useRef(currentSection);
  const scrollRatioRef = useRef(0);
  const relatedBooks = getRelatedBooks(book);

  useEffect(() => {
    currentSectionRef.current = currentSection;
  }, [currentSection]);

  useEffect(() => {
    scrollRatioRef.current = scrollRatio;
  }, [scrollRatio]);

  const readerItems = useMemo<ReaderItem[]>(
    () =>
      book.sections.flatMap((section) => {
        const chunks = chunkBlocks(section.blocks);
        return chunks.map((blocks, chunkIndex) => ({
          key: `${section.id}-${chunkIndex}`,
          section,
          blocks,
          chunkIndex,
          chunkCount: chunks.length,
          charCount: blocks.reduce((total, block) => total + (block.text?.length ?? 0), 0),
        }));
      }),
    [book.sections]
  );

  const sectionIndexByNo = useMemo(() => {
    const indexByNo = new Map<number, number>();
    readerItems.forEach((item, index) => {
      if (!indexByNo.has(item.section.number)) indexByNo.set(item.section.number, index);
    });
    return indexByNo;
  }, [readerItems]);

  const charMap = useMemo(
    () =>
      readerItems.reduce<{ offsets: number[]; total: number }>(
        (acc, item) => {
          acc.offsets.push(acc.total);
          acc.total += Math.max(1, item.charCount);
          return acc;
        },
        { offsets: [], total: 0 }
      ),
    [readerItems]
  );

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
    savedProgressRef.current = null;
    const resetFrame = requestAnimationFrame(() => {
      setReady(false);
      setSettingsReady(false);
    });
    Promise.all([getSettings(), getProgress(book.slug), getBookmarks(book.slug)]).then(([nextSettings, progress, saved]) => {
      if (!active) return;
      setSettings(nextSettings);
      savedProgressRef.current = progress;
      setBookmarks(saved);
      setSettingsReady(true);
    });
    return () => {
      active = false;
      cancelAnimationFrame(resetFrame);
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

  const jumpToIndex = useCallback(
    (index: number) => {
      const target = Math.min(Math.max(0, index), Math.max(0, readerItems.length - 1));
      itemHeightsRef.current.clear();
      itemTopsRef.current.clear();
      prependRef.current = null;
      resetRef.current = target;
      setListVisible(false);
      setWindowStart(target);
      setWindowEnd(Math.min(readerItems.length, target + READER_WINDOW_SIZE));
      requestAnimationFrame(() => {
        scrollRef.current?.scrollTo({ y: 0, animated: false });
        setListVisible(true);
        resetRef.current = null;
      });
    },
    [readerItems.length]
  );

  const indexForRatio = useCallback(
    (ratio: number) => {
      const target = clampRatio(ratio) * charMap.total;
      let index = 0;
      for (let i = 0; i < charMap.offsets.length; i += 1) {
        if (charMap.offsets[i] <= target) index = i;
        else break;
      }
      return index;
    },
    [charMap]
  );

  const seekToRatio = useCallback(
    (ratio: number) => {
      const clamped = clampRatio(ratio);
      setScrollRatio(clamped);
      scrollRatioRef.current = clamped;
      jumpToIndex(indexForRatio(clamped));
    },
    [indexForRatio, jumpToIndex]
  );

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

  const handleItemLayout = useCallback((index: number, top: number, height: number) => {
    itemTopsRef.current.set(index, top);
    itemHeightsRef.current.set(index, height);

    const pending = prependRef.current;
    if (!pending || index < pending.start || index >= pending.end) return;
    pending.received.add(index);
    if (pending.received.size < pending.end - pending.start) return;

    let addedHeight = 0;
    for (let i = pending.start; i < pending.end; i += 1) {
      addedHeight += itemHeightsRef.current.get(i) ?? 0;
    }
    prependRef.current = null;
    scrollRef.current?.scrollTo({ y: Math.max(0, pending.previousY + addedHeight), animated: false });
    setListVisible(true);
  }, []);

  const loadOlder = useCallback(() => {
    setWindowStart((start) => {
      if (start <= 0 || prependRef.current) return start;
      const nextStart = Math.max(0, start - READER_WINDOW_SIZE);
      prependRef.current = {
        start: nextStart,
        end: start,
        previousY: scrollMetricsRef.current.y,
        received: new Set<number>(),
      };
      setListVisible(false);
      return nextStart;
    });
  }, []);

  const loadNewer = useCallback(() => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setWindowEnd((end) => Math.min(readerItems.length, end + READER_WINDOW_SIZE));
    requestAnimationFrame(() => {
      loadingRef.current = false;
    });
  }, [readerItems.length]);

  const scrollToSection = useCallback(
    (section: BookSection) => {
      const index = sectionIndexByNo.get(section.number);
      if (index == null) return;
      setTocOpen(false);
      currentSectionRef.current = section;
      setCurrentSection(section);
      jumpToIndex(index);
      void saveProgress({
        slug: book.slug,
        ratio: clampRatio((charMap.offsets[index] ?? 0) / Math.max(1, charMap.total)),
        sectionNo: section.number,
        sectionTitle: section.title,
        updatedAt: Date.now(),
      });
    },
    [book.slug, charMap, jumpToIndex, sectionIndexByNo]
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
      scrollMetricsRef.current = { y, contentHeight, layoutHeight };

      if (y <= 4 && windowStart > 0 && !prependRef.current) {
        loadOlder();
        return;
      }
      if (y + layoutHeight >= contentHeight - LOAD_THRESHOLD && windowEnd < readerItems.length) {
        loadNewer();
      }

      let activeIndex = windowStart;
      for (let i = windowStart; i < windowEnd; i += 1) {
        const top = itemTopsRef.current.get(i);
        if (top != null && top <= y + 8) activeIndex = i;
      }

      const activeItem = readerItems[activeIndex];
      if (!activeItem) return;

      const top = itemTopsRef.current.get(activeIndex) ?? 0;
      const height = Math.max(1, itemHeightsRef.current.get(activeIndex) ?? 1);
      const fraction = clampRatio((y - top) / height);
      const ratio = clampRatio(
        ((charMap.offsets[activeIndex] ?? 0) + fraction * Math.max(1, activeItem.charCount)) /
          Math.max(1, charMap.total)
      );

      scrollRatioRef.current = ratio;
      if (!seekingRef.current) setScrollRatio(ratio);
      if (activeItem.section.number !== currentSectionRef.current.number) {
        currentSectionRef.current = activeItem.section;
        setCurrentSection(activeItem.section);
      }
      rememberProgress(activeItem.section, ratio);
    },
    [charMap, loadNewer, loadOlder, readerItems, rememberProgress, windowEnd, windowStart]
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

  const renderItem = useCallback(
    ({ item, index }: { item: ReaderItem; index: number }) => (
      <View
        style={styles.sectionBlock}
        onLayout={(event) => handleItemLayout(index, event.nativeEvent.layout.y, event.nativeEvent.layout.height)}>
        {item.chunkIndex === 0 ? (
          <>
            <View style={[styles.sectionDivider, { backgroundColor: colors.border }]}>
              <View style={[styles.sectionDividerAccent, { backgroundColor: Palette.accent }]} />
            </View>
            <View style={[styles.sectionHeading, rtl && styles.rowReverse]}>
              <Text style={[styles.sectionNumber, { color: Palette.accentStrong }]}>
                {rtl ? `${item.section.number} / ${book.sectionCount}` : `${item.section.number} OF ${book.sectionCount}`}
              </Text>
              <Text style={[styles.sectionTitle, { color: colors.text, ...textDirectionStyle }]}>{item.section.title}</Text>
            </View>
          </>
        ) : null}
        {item.blocks.map((block) => (
            <BlockView key={block.id} block={block} settings={settings} rtl={rtl} urdu={book.language === 'Urdu'} />
        ))}
        {item.chunkIndex === item.chunkCount - 1 && item.section.number === book.sectionCount ? (
          <Text style={[styles.endMark, { color: colors.textTertiary }]}>End of this {brand.ui.editionLabel}</Text>
        ) : null}
      </View>
    ),
    [book.language, book.sectionCount, colors.border, colors.text, colors.textTertiary, handleItemLayout, rtl, settings, textDirectionStyle]
  );

  const renderTocItem = useCallback(
    ({ item: section }: { item: BookSection }) => {
      const active = section.number === currentSection.number;
      return (
        <Pressable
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
    },
    [colors.backgroundElement, colors.border, colors.text, currentSection.number, rtl, scrollToSection, textDirectionStyle]
  );

  useEffect(() => {
    if (!settingsReady || ready) return;
    const frame = requestAnimationFrame(() => {
      const saved = savedProgressRef.current;
      let index = requestedSectionNo != null ? sectionIndexByNo.get(requestedSectionNo) : undefined;
      if (index == null && saved?.sectionNo != null) index = sectionIndexByNo.get(saved.sectionNo);
      if (index == null && saved?.ratio) index = indexForRatio(clampRatio(saved.ratio));
      const target = index ?? 0;
      const section = readerItems[target]?.section ?? book.sections[0] ?? emptySection(book);
      currentSectionRef.current = section;
      setCurrentSection(section);
      setReady(true);
      jumpToIndex(target);
    });
    return () => cancelAnimationFrame(frame);
  }, [book, book.sections, indexForRatio, jumpToIndex, readerItems, ready, requestedSectionNo, sectionIndexByNo, settingsReady]);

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

      {ready ? (
        <ScrollView
          ref={scrollRef}
          style={[styles.list, !listVisible && styles.listHidden]}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={[styles.content, { paddingTop: 0, paddingBottom: 120 + insets.bottom }]}
          onLayout={(event) => {
            scrollMetricsRef.current.layoutHeight = event.nativeEvent.layout.height;
          }}
          onContentSizeChange={(_, contentHeight) => {
            scrollMetricsRef.current.contentHeight = contentHeight;
          }}
          onScroll={(event) => {
            const { contentOffset, contentSize, layoutMeasurement } = event.nativeEvent;
            handleScroll(contentOffset.y, contentSize.height, layoutMeasurement.height);
          }}
          scrollEventThrottle={16}>
          {readerItems.slice(windowStart, windowEnd).map((item, offset) => (
            <Fragment key={item.key}>{renderItem({ item, index: windowStart + offset })}</Fragment>
          ))}
        </ScrollView>
      ) : (
        <View style={styles.list} />
      )}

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

      {tocOpen ? (
      <Modal visible transparent animationType="fade" onRequestClose={() => setTocOpen(false)}>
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
            <FlatList
              style={styles.sheetListFlex}
              data={filteredSections}
              keyExtractor={(item) => item.id}
              renderItem={renderTocItem}
              extraData={currentSection.number}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
              contentContainerStyle={styles.sheetList}
              initialNumToRender={12}
              maxToRenderPerBatch={12}
              windowSize={7}
            />
          </View>
        </View>
      </Modal>
      ) : null}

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

function BlockView({ block, settings, rtl, urdu }: { block: BookBlock; settings: ReaderSettings; rtl: boolean; urdu: boolean }) {
  const colors = useAppColors();
  const directionStyle: { writingDirection: 'rtl' | 'ltr'; textAlign: 'right' | 'left' } = {
    writingDirection: rtl ? 'rtl' : 'ltr',
    textAlign: rtl ? 'right' : 'left',
  };

  if (block.type === 'heading') {
    return (
      <Text style={[styles.blockHeading, urdu && { fontFamily: Fonts.urdu }, { color: colors.text, ...directionStyle }]}>
        {block.text}
      </Text>
    );
  }

  if (block.runs?.length) {
    return (
      <Text
        style={[
          styles.bodyText,
          urdu && { fontFamily: Fonts.urdu },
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
        urdu && { fontFamily: Fonts.urdu },
        { color: colors.text, fontSize: settings.fontSize, lineHeight: Math.round(settings.fontSize * settings.lineSpacing), ...directionStyle },
      ]}>
      {block.type === 'list' ? `• ${block.text}` : block.text}
    </Text>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { flex: 1 },
  listHidden: { opacity: 0 },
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
  sectionBlock: { width: '100%', maxWidth: ReadingWidth, alignSelf: 'center', paddingTop: 6 },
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
  sheet: { height: '84%', borderTopLeftRadius: 16, borderTopRightRadius: 16, borderWidth: 1, borderBottomWidth: 0 },
  sheetHandleWrap: { alignItems: 'center', paddingTop: 10, paddingBottom: 2 },
  sheetHandle: { width: 42, height: 4, borderRadius: 999 },
  sheetHeader: { paddingHorizontal: 20, paddingVertical: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 },
  sheetTitle: { fontSize: 27, lineHeight: 33, marginTop: 4 },
  closeButton: { paddingVertical: 8, paddingHorizontal: 4 },
  closeText: { fontSize: 13, fontWeight: '700' },
  sheetSearch: { marginHorizontal: 20, borderWidth: 1, borderRadius: 6, paddingHorizontal: 12, justifyContent: 'center' },
  sheetListFlex: { flex: 1 },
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
