import React, { useMemo } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  Rect,
  Stop,
} from 'react-native-svg';
import { Book, SpineStyleId } from '../types/models';
import { pickSpineColor } from '../db/repositories';

export const SPINE_STYLE_OPTIONS: Array<{
  id: SpineStyleId;
  label: string;
  hint: string;
}> = [
  { id: 'auto', label: 'Auto Mix', hint: 'Curated mix' },
  { id: 'modern', label: 'Modern', hint: 'Bookly vertical' },
  { id: 'botanical', label: 'Botanical', hint: 'Pressed florals' },
  { id: 'celestial', label: 'Celestial', hint: 'Moon & stars' },
  { id: 'plaque', label: 'Plaque', hint: 'Framed crest' },
  { id: 'vintage', label: 'Vintage', hint: 'Scrollwork' },
];

export const SPINE_FOIL_PRESETS: Array<{ label: string; hex: string | undefined }> = [
  { label: 'Auto', hex: undefined },
  { label: 'Ivory', hex: '#F5EFE2' },
  { label: 'Gold', hex: '#F4CF6D' },
  { label: 'Rose', hex: '#F4B6CE' },
  { label: 'Ink', hex: '#1E2328' },
];

function hashString(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) | 0;
  }
  return Math.abs(h);
}

export function isLightHex(hex: string): boolean {
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.68;
}

export function resolveEffectiveSpineStyle(book: Pick<Book, 'title' | 'genres' | 'spineStyle'>): Exclude<SpineStyleId, 'auto'> {
  if (book.spineStyle && book.spineStyle !== 'auto') {
    return book.spineStyle;
  }
  const combined = `${book.title} ${(book.genres || []).join(' ')}`.toLowerCase();
  if (/fantasy|magic|witch|curse|spell|myth|dragon|arcane|potion|grimoire/.test(combined)) {
    const arcaneStyles: Array<Exclude<SpineStyleId, 'auto'>> = ['celestial', 'botanical', 'plaque', 'vintage'];
    return arcaneStyles[hashString(book.title) % arcaneStyles.length];
  }
  const pool: Array<Exclude<SpineStyleId, 'auto'>> = [
    'modern',
    'modern',
    'botanical',
    'celestial',
    'plaque',
    'vintage',
  ];
  return pool[hashString(book.title) % pool.length];
}

export function resolveSpineDimensions(book: Pick<Book, 'title' | 'totalPages'>): {
  width: number;
  height: number;
} {
  const h = hashString(book.title);
  const pages = Math.max(0, book.totalPages || 0);
  const width =
    pages >= 520 ? 40 : pages >= 360 ? 37 : pages >= 220 ? 34 : 31 + (h % 4);
  const height = 118 + ((pages > 0 ? pages : h) % 27);
  return { width, height };
}

interface Props {
  book: Book;
  orientation?: 'VERTICAL' | 'HORIZONTAL';
  widthOverride?: number;
  heightOverride?: number;
  isSelected?: boolean;
}

function areBookSpinePropsEqual(prev: Props, next: Props): boolean {
  return (
    prev.orientation === next.orientation &&
    prev.widthOverride === next.widthOverride &&
    prev.heightOverride === next.heightOverride &&
    prev.isSelected === next.isSelected &&
    prev.book.localId === next.book.localId &&
    prev.book.syncDate === next.book.syncDate &&
    prev.book.title === next.book.title &&
    prev.book.author === next.book.author &&
    prev.book.totalPages === next.book.totalPages &&
    prev.book.spineColorHex === next.book.spineColorHex &&
    prev.book.spineStyle === next.book.spineStyle &&
    prev.book.spineFoilHex === next.book.spineFoilHex &&
    prev.book.localSpinePath === next.book.localSpinePath
  );
}

export const BookSpineView = React.memo(function BookSpineView({
  book,
  orientation = 'VERTICAL',
  widthOverride,
  heightOverride,
  isSelected = false,
}: Props) {
  const spineColor = book.spineColorHex || pickSpineColor(book.title);
  const effectiveStyle = useMemo(
    () => resolveEffectiveSpineStyle(book),
    [book.title, book.genres, book.spineStyle]
  );
  const dims = useMemo(() => resolveSpineDimensions(book), [book.title, book.totalPages]);

  const width = widthOverride ?? dims.width;
  const height = heightOverride ?? dims.height;

  const foilColor = useMemo(() => {
    if (book.spineFoilHex) return book.spineFoilHex;
    return isLightHex(spineColor) ? '#231F1D' : '#F4EFE4';
  }, [book.spineFoilHex, spineColor]);

  const subFoilColor = useMemo(() => {
    if (book.spineFoilHex) return book.spineFoilHex;
    return isLightHex(spineColor) ? 'rgba(35,31,29,0.72)' : 'rgba(244,239,228,0.82)';
  }, [book.spineFoilHex, spineColor]);

  const borderColor = isSelected ? '#FFFFFF' : 'rgba(10,12,16,0.34)';

  if (orientation === 'HORIZONTAL') {
    const hWidth = widthOverride ?? Math.min(116, Math.max(88, 86 + (book.totalPages % 24)));
    const hHeight = heightOverride ?? 26;
    return (
      <View
        style={[
          styles.horizontalWrap,
          { width: hWidth },
          isSelected && {
            borderWidth: 2,
            borderColor: '#FFFFFF',
            borderRadius: 6,
            padding: 1,
          },
        ]}
      >
        <View
          style={[
            styles.horizontalSpine,
            {
              height: hHeight,
              backgroundColor: spineColor,
              borderColor: 'rgba(0,0,0,0.22)',
            },
          ]}
        >
          {book.localSpinePath ? (
            <Image
              source={{ uri: book.localSpinePath }}
              fadeDuration={0}
              style={StyleSheet.absoluteFill}
              resizeMode="cover"
            />
          ) : (
            <>
              <View style={[styles.hBand, { left: 6, backgroundColor: foilColor }]} />
              <Text
                numberOfLines={1}
                style={[styles.horizontalText, { color: foilColor }]}
              >
                {book.title}
              </Text>
              <View style={[styles.hBand, { right: 6, backgroundColor: foilColor }]} />
            </>
          )}
        </View>
        <View style={styles.pageEdge}>
          <View style={styles.pageEdgeLine} />
        </View>
      </View>
    );
  }

  const gradId = `sp_${book.localId.replace(/[^a-zA-Z0-9]/g, '').slice(0, 12)}_${effectiveStyle}`;
  const shortGenre = book.genres?.[0] || book.publisher || '';

  return (
    <View
      style={[
        styles.spineOuter,
        {
          width,
          height,
          backgroundColor: spineColor,
          borderColor,
          borderWidth: isSelected ? 2.4 : 0.9,
        },
      ]}
    >
      {/* 3D Cylindrical Spine Shading */}
      <Svg
        pointerEvents="none"
        width="100%"
        height="100%"
        viewBox={`0 0 ${width} ${height}`}
        style={StyleSheet.absoluteFill}
      >
        <Defs>
          <LinearGradient id={gradId} x1="0" y1="0" x2="1" y2="0">
            <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.26" />
            <Stop offset="14%" stopColor="#FFFFFF" stopOpacity="0.08" />
            <Stop offset="62%" stopColor="#000000" stopOpacity="0.0" />
            <Stop offset="100%" stopColor="#000000" stopOpacity="0.34" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width={width} height={height} fill={`url(#${gradId})`} />
        {/* Headband & foot cloth edges */}
        <Rect x="1.5" y="1.5" width={width - 3} height="2.2" fill={foilColor} opacity={0.22} />
        <Rect x="1.5" y={height - 3.7} width={width - 3} height="2.2" fill={foilColor} opacity={0.22} />
      </Svg>

      {book.localSpinePath ? (
        <Image
          source={{ uri: book.localSpinePath }}
          fadeDuration={0}
          style={[StyleSheet.absoluteFill, { opacity: 0.96 }]}
          resizeMode="cover"
        />
      ) : effectiveStyle === 'modern' ? (
        <View style={styles.modernInner}>
          {/* Bookly-style vertical spine: rotated title + author + bottom tag */}
          <View
            style={{
              width: height - 22,
              height: width - 4,
              transform: [{ rotate: '-90deg' }],
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              paddingHorizontal: 3,
              gap: 6,
            }}
          >
            <Text
              numberOfLines={1}
              style={{
                color: subFoilColor,
                fontSize: width >= 36 ? 7.8 : 7,
                fontWeight: '600',
                maxWidth: (height - 26) * 0.34,
              }}
            >
              {book.author}
            </Text>
            <Text
              numberOfLines={1}
              style={{
                color: foilColor,
                fontSize: width >= 36 ? 10.5 : 9.4,
                fontWeight: '800',
                flex: 1,
                textAlign: 'right',
                letterSpacing: 0.15,
              }}
            >
              {book.title}
            </Text>
          </View>
          {shortGenre ? (
            <View style={[styles.modernTag, { borderTopColor: subFoilColor }]}>
              <Text numberOfLines={1} style={[styles.modernTagText, { color: subFoilColor }]}>
                {shortGenre.slice(0, 7)}
              </Text>
            </View>
          ) : null}
        </View>
      ) : effectiveStyle === 'botanical' ? (
        <View style={styles.ornateFill}>
          <Svg
            pointerEvents="none"
            width="100%"
            height="100%"
            viewBox={`0 0 ${width} ${height}`}
            style={StyleSheet.absoluteFill}
          >
            {/* Raised spine bands */}
            <Rect x="1" y={height * 0.32} width={width - 2} height="2.4" fill="#000" opacity={0.28} />
            <Rect x="1" y={height * 0.31} width={width - 2} height="1.2" fill={foilColor} opacity={0.7} />
            <Rect x="1" y={height * 0.66} width={width - 2} height="2.4" fill="#000" opacity={0.28} />
            <Rect x="1" y={height * 0.65} width={width - 2} height="1.2" fill={foilColor} opacity={0.7} />

            {/* Top blossom & sparkles */}
            <G transform={`translate(${width / 2}, 18)`}>
              <Path d="M0 13 Q-3 4 0 -4" fill="none" stroke={foilColor} strokeWidth="1.2" />
              <Path d="M0 7 C-7 5, -9 -1, -3 -2 C0 -1, 0 4, 0 7 Z" fill={foilColor} opacity={0.85} />
              <Path d="M0 4 C7 1, 9 -5, 3 -6 C0 -4, 0 1, 0 4 Z" fill={foilColor} opacity={0.75} />
              <Circle cx="0" cy="-7" r="3.4" fill="none" stroke={foilColor} strokeWidth="1.1" />
              <Circle cx="0" cy="-7" r="1.2" fill={foilColor} />
              <Circle cx="-8" cy="-8" r="0.9" fill={foilColor} />
              <Circle cx="8" cy="3" r="0.9" fill={foilColor} />
            </G>

            {/* Bottom botanical stem */}
            <G transform={`translate(${width / 2}, ${height - 20})`}>
              <Path d="M0 12 Q3 2 -1 -8" fill="none" stroke={foilColor} strokeWidth="1.2" />
              <Path d="M0 4 C-7 1, -8 -5, -2 -5 Z" fill={foilColor} opacity={0.85} />
              <Path d="M0 -1 C7 -3, 8 -9, 2 -9 Z" fill={foilColor} opacity={0.8} />
              <Circle cx="-6" cy="-10" r="1" fill={foilColor} />
              <Circle cx="7" cy="6" r="1" fill={foilColor} />
            </G>
          </Svg>

          <View style={styles.botanicalTitleBand}>
            <Text
              numberOfLines={3}
              style={[styles.ornateTitle, { color: foilColor, fontSize: width >= 36 ? 7.6 : 6.8 }]}
            >
              {book.title.toUpperCase()}
            </Text>
          </View>
        </View>
      ) : effectiveStyle === 'celestial' ? (
        <View style={styles.ornateFill}>
          <Svg
            pointerEvents="none"
            width="100%"
            height="100%"
            viewBox={`0 0 ${width} ${height}`}
            style={StyleSheet.absoluteFill}
          >
            <Rect
              x="3"
              y="6"
              width={width - 6}
              height={height - 12}
              rx="1.5"
              fill="none"
              stroke={foilColor}
              strokeWidth="0.9"
              opacity={0.78}
            />
            {/* Mystic eye & rays */}
            <G transform={`translate(${width / 2}, 22)`}>
              <Path d="M-8 0 Q0 -6 8 0 Q0 6 -8 0 Z" fill="none" stroke={foilColor} strokeWidth="1.1" />
              <Circle cx="0" cy="0" r="2.2" fill={foilColor} />
              <Line x1="0" y1="-8" x2="0" y2="-11" stroke={foilColor} strokeWidth="1" />
              <Line x1="-6" y1="-6" x2="-8" y2="-8" stroke={foilColor} strokeWidth="0.9" />
              <Line x1="6" y1="-6" x2="8" y2="-8" stroke={foilColor} strokeWidth="0.9" />
              <Line x1="0" y1="8" x2="0" y2="11" stroke={foilColor} strokeWidth="1" />
            </G>
            {/* Bottom celestial crescent & triangle */}
            <G transform={`translate(${width / 2}, ${height - 22})`}>
              <Polygon
                points="0,-9 7,3 -7,3"
                fill="none"
                stroke={foilColor}
                strokeWidth="1"
              />
              <Circle cx="0" cy="-2" r="1.4" fill={foilColor} />
              <Path d="M-5 8 Q0 13 5 8" fill="none" stroke={foilColor} strokeWidth="1.2" />
              <Circle cx="-7" cy="6" r="0.9" fill={foilColor} />
              <Circle cx="7" cy="6" r="0.9" fill={foilColor} />
            </G>
          </Svg>

          <View style={styles.centerOrnateBox}>
            <Text
              numberOfLines={4}
              style={[styles.ornateTitle, { color: foilColor, fontSize: width >= 36 ? 7.8 : 6.9 }]}
            >
              {book.title.toUpperCase()}
            </Text>
          </View>
        </View>
      ) : effectiveStyle === 'plaque' ? (
        <View style={styles.ornateFill}>
          <Svg
            pointerEvents="none"
            width="100%"
            height="100%"
            viewBox={`0 0 ${width} ${height}`}
            style={StyleSheet.absoluteFill}
          >
            {/* Double outer rules */}
            <Rect
              x="2.5"
              y="5"
              width={width - 5}
              height={height - 10}
              fill="none"
              stroke={foilColor}
              strokeWidth="0.8"
              opacity={0.6}
            />
            {/* Framed title plaque */}
            <Rect
              x="4"
              y={height * 0.2}
              width={width - 8}
              height={height * 0.4}
              rx="1.5"
              fill="rgba(0,0,0,0.16)"
              stroke={foilColor}
              strokeWidth="1"
            />
            {/* Decorative scroll flourishes */}
            <Path
              d={`M ${width * 0.28} ${height * 0.14} Q ${width * 0.5} ${height * 0.1} ${width * 0.72} ${height * 0.14}`}
              fill="none"
              stroke={foilColor}
              strokeWidth="1"
            />
            <Path
              d={`M ${width * 0.25} ${height * 0.72} C ${width * 0.45} ${height * 0.68}, ${width * 0.55} ${height * 0.78}, ${width * 0.75} ${height * 0.74}`}
              fill="none"
              stroke={foilColor}
              strokeWidth="1"
            />
            <Line
              x1="6"
              y1={height - 17}
              x2={width - 6}
              y2={height - 17}
              stroke={foilColor}
              strokeWidth="0.8"
              opacity={0.7}
            />
          </Svg>

          <View style={[styles.plaqueBox, { top: height * 0.22, height: height * 0.36 }]}>
            <Text
              numberOfLines={3}
              style={[styles.ornateTitle, { color: foilColor, fontSize: width >= 36 ? 7.4 : 6.6 }]}
            >
              {book.title.toUpperCase()}
            </Text>
          </View>
          <Text style={[styles.volTag, { color: subFoilColor }]}>
            {book.author.split(' ').slice(-1)[0]?.slice(0, 6).toUpperCase() || 'VOL I'}
          </Text>
        </View>
      ) : (
        /* Vintage scrollwork */
        <View style={styles.ornateFill}>
          <Svg
            pointerEvents="none"
            width="100%"
            height="100%"
            viewBox={`0 0 ${width} ${height}`}
            style={StyleSheet.absoluteFill}
          >
            <Rect
              x="3"
              y="6"
              width={width - 6}
              height={height - 12}
              rx="2"
              fill="none"
              stroke={foilColor}
              strokeWidth="0.9"
              opacity={0.72}
            />
            <Path
              d={`M ${width * 0.3} 16 C ${width * 0.75} 16, ${width * 0.25} 26, ${width * 0.7} 26`}
              fill="none"
              stroke={foilColor}
              strokeWidth="1.2"
              opacity={0.85}
            />
            <Path
              d={`M ${width * 0.3} ${height - 26} C ${width * 0.75} ${height - 26}, ${width * 0.25} ${height - 16}, ${width * 0.7} ${height - 16}`}
              fill="none"
              stroke={foilColor}
              strokeWidth="1.2"
              opacity={0.85}
            />
          </Svg>
          <View style={styles.centerOrnateBox}>
            <Text
              numberOfLines={4}
              style={[
                styles.ornateTitle,
                { color: foilColor, fontStyle: 'italic', fontSize: width >= 36 ? 8 : 7.2 },
              ]}
            >
              {book.title}
            </Text>
          </View>
        </View>
      )}
    </View>
  );
}, areBookSpinePropsEqual);

const styles = StyleSheet.create({
  spineOuter: {
    borderRadius: 4,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.32,
    shadowRadius: 4,
    shadowOffset: { width: 2, height: 2 },
    elevation: 6,
  },
  modernInner: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 5,
  },
  modernTag: {
    position: 'absolute',
    bottom: 4,
    left: 3,
    right: 3,
    borderTopWidth: 0.6,
    paddingTop: 2,
    alignItems: 'center',
  },
  modernTagText: {
    fontSize: 5.8,
    fontWeight: '700',
  },
  ornateFill: {
    flex: 1,
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  botanicalTitleBand: {
    paddingHorizontal: 3,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -2,
  },
  centerOrnateBox: {
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plaqueBox: {
    position: 'absolute',
    left: 4,
    right: 4,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 2,
  },
  ornateTitle: {
    fontWeight: '800',
    textAlign: 'center',
    lineHeight: 9.5,
  },
  volTag: {
    position: 'absolute',
    bottom: 7,
    fontSize: 6.2,
    fontWeight: '700',
    letterSpacing: 0.4,
  },
  horizontalWrap: {
    justifyContent: 'flex-end',
    position: 'relative',
    shadowColor: '#000',
    shadowOpacity: 0.26,
    shadowRadius: 3,
    shadowOffset: { width: 1, height: 2 },
    elevation: 4,
  },
  horizontalSpine: {
    borderRadius: 4,
    borderWidth: 0.8,
    justifyContent: 'center',
    paddingHorizontal: 12,
    overflow: 'hidden',
  },
  hBand: {
    position: 'absolute',
    top: 2,
    bottom: 2,
    width: 2,
    borderRadius: 1,
    opacity: 0.55,
  },
  horizontalText: {
    fontSize: 10,
    fontWeight: '800',
    textAlign: 'center',
  },
  pageEdge: {
    height: 6,
    marginHorizontal: 4,
    backgroundColor: '#F3EFE6',
    borderBottomLeftRadius: 2,
    borderBottomRightRadius: 2,
    justifyContent: 'center',
  },
  pageEdgeLine: {
    height: 1,
    backgroundColor: 'rgba(130,115,95,0.28)',
    marginHorizontal: 3,
  },
});
