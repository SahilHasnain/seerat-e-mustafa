import { Image, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';

import { useAppColors } from '@/components/ui';
import { Fonts, Palette } from '@/constants/theme';
import type { Book } from '@/lib/content-types';

const covers: Record<string, ImageSourcePropType> = {
  'seerate-mustafa': require('../../brands/seerat-e-mustafa/assets/images/seerate-mustafa.png'),
};

export default function BookCover({
  book,
  width = 112,
  height = 158,
}: {
  book: Book;
  width?: number;
  height?: number;
}) {
  const colors = useAppColors();
  const source = covers[book.slug];

  if (source) {
    return (
      <Image
        source={source}
        style={[{ width, height, borderRadius: 3 }]}
        resizeMode="cover"
        accessibilityLabel={`${book.title} cover`}
      />
    );
  }

  return (
    <View
      style={[
        styles.fallback,
        { width, height, backgroundColor: Palette.inkGreen, borderColor: colors.border },
      ]}>
      <View style={styles.innerBorder} />
      <Text style={styles.initial} numberOfLines={2}>
        {book.title.split(' ').slice(0, 2).join(' ')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  fallback: { borderRadius: 3, borderWidth: 1, alignItems: 'center', justifyContent: 'center', padding: 14 },
  innerBorder: {
    position: 'absolute',
    top: 8,
    right: 8,
    bottom: 8,
    left: 8,
    borderWidth: 1,
    borderColor: 'rgba(232,214,181,0.55)',
    borderRadius: 2,
  },
  initial: { color: Palette.accentSoft, fontFamily: Fonts.serif, fontSize: 20, lineHeight: 26, textAlign: 'center' },
});
