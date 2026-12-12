import React, { useEffect, useState } from 'react';
import { Image, ImageStyle, StyleProp, StyleSheet, Text, View, ViewStyle } from 'react-native';
import { Book } from '../types/models';
import { pickSpineColor } from '../db/repositories';

interface Props {
  book: Pick<Book, 'title' | 'author' | 'coverUrl' | 'localCoverPath' | 'spineColorHex'> &
    Partial<Pick<Book, 'localId' | 'syncDate'>>;
  width: number;
  height: number;
  borderRadius?: number;
  style?: StyleProp<ViewStyle & ImageStyle>;
}

function areBookCoverPropsEqual(prev: Props, next: Props): boolean {
  if (
    prev.width !== next.width ||
    prev.height !== next.height ||
    prev.borderRadius !== next.borderRadius ||
    prev.style !== next.style
  ) {
    return false;
  }
  if (
    prev.book.localId &&
    next.book.localId &&
    prev.book.syncDate !== undefined &&
    next.book.syncDate !== undefined
  ) {
    return (
      prev.book.localId === next.book.localId &&
      prev.book.syncDate === next.book.syncDate &&
      prev.book.localCoverPath === next.book.localCoverPath &&
      prev.book.coverUrl === next.book.coverUrl &&
      prev.book.spineColorHex === next.book.spineColorHex
    );
  }
  return (
    prev.book.title === next.book.title &&
    prev.book.author === next.book.author &&
    prev.book.coverUrl === next.book.coverUrl &&
    prev.book.localCoverPath === next.book.localCoverPath &&
    prev.book.spineColorHex === next.book.spineColorHex
  );
}

export const BookCover = React.memo(function BookCover({
  book,
  width,
  height,
  borderRadius = 8,
  style,
}: Props) {
  const uri = book.localCoverPath || book.coverUrl;
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  const bg = book.spineColorHex || pickSpineColor(book.title);

  if (uri && !failed) {
    return (
      <Image
        source={uri.startsWith('http') ? { uri, cache: 'force-cache' } : { uri }}
        fadeDuration={0}
        onError={() => setFailed(true)}
        style={[
          {
            width,
            height,
            borderRadius,
            backgroundColor: bg,
          },
          style as StyleProp<ImageStyle>,
        ]}
        resizeMode="cover"
      />
    );
  }

  return (
    <View
      style={[
        styles.placeholder,
        {
          width,
          height,
          borderRadius,
          backgroundColor: bg,
        },
        style,
      ]}
    >
      <View style={styles.spineStripe} />
      <Text numberOfLines={3} style={[styles.title, { fontSize: Math.max(10, width * 0.12) }]}>
        {book.title}
      </Text>
      <Text numberOfLines={1} style={[styles.author, { fontSize: Math.max(8, width * 0.09) }]}>
        {book.author}
      </Text>
    </View>
  );
}, areBookCoverPropsEqual);

const styles = StyleSheet.create({
  placeholder: {
    padding: 8,
    justifyContent: 'space-between',
    overflow: 'hidden',
  },
  spineStripe: {
    position: 'absolute',
    left: 0,
    top: 0,
    bottom: 0,
    width: 6,
    backgroundColor: 'rgba(0,0,0,0.22)',
  },
  title: {
    color: '#FFFFFF',
    fontWeight: '700',
    marginLeft: 4,
    marginTop: 4,
  },
  author: {
    color: 'rgba(255,255,255,0.85)',
    marginLeft: 4,
  },
});
