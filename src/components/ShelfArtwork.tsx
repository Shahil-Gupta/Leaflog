import React from 'react';
import { StyleSheet, View } from 'react-native';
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
import {
  MascotCostumeId,
  ShelfEdgeDecorationId,
  ShelfStyleId,
} from '../types/models';

export interface ShelfStyleMeta {
  id: ShelfStyleId;
  name: string;
  bgBase: string;
  bgAccent: string;
  grainColor: string;
  plankTop: string;
  plankFront: string;
  plankShadow: string;
  isLightBg: boolean;
  textureKind: 'wood_blue' | 'wood_oak' | 'tweed' | 'clean_white';
}

export const SHELF_STYLES: ShelfStyleMeta[] = [
  {
    id: 'bookly',
    name: 'Bookly',
    bgBase: '#186E92',
    bgAccent: '#105473',
    grainColor: '#0B435E',
    plankTop: '#F9B1CA',
    plankFront: '#EC6E9B',
    plankShadow: 'rgba(5, 22, 36, 0.36)',
    isLightBg: false,
    textureKind: 'wood_blue',
  },
  {
    id: 'midnight',
    name: 'Midnight',
    bgBase: '#272940',
    bgAccent: '#1B1D30',
    grainColor: '#131526',
    plankTop: '#4A4366',
    plankFront: '#312C48',
    plankShadow: 'rgba(6, 7, 16, 0.52)',
    isLightBg: false,
    textureKind: 'wood_blue',
  },
  {
    id: 'wood',
    name: 'Wood',
    bgBase: '#5C4231',
    bgAccent: '#4B3526',
    grainColor: '#3E2B1E',
    plankTop: '#CDB193',
    plankFront: '#9C7B5C',
    plankShadow: 'rgba(20, 12, 6, 0.38)',
    isLightBg: false,
    textureKind: 'wood_oak',
  },
  {
    id: 'cosy',
    name: 'Cosy',
    bgBase: '#3A342E',
    bgAccent: '#2F2A25',
    grainColor: '#4E463F',
    plankTop: '#563D2D',
    plankFront: '#382519',
    plankShadow: 'rgba(10, 8, 6, 0.45)',
    isLightBg: false,
    textureKind: 'tweed',
  },
  {
    id: 'white',
    name: 'White',
    bgBase: '#F2F0EB',
    bgAccent: '#EAE7E0',
    grainColor: '#DFDCD4',
    plankTop: '#FFFFFF',
    plankFront: '#E5E2DA',
    plankShadow: 'rgba(0, 0, 0, 0.12)',
    isLightBg: true,
    textureKind: 'clean_white',
  },
];

export function getShelfStyle(id?: ShelfStyleId | null): ShelfStyleMeta {
  return SHELF_STYLES.find((s) => s.id === id) || SHELF_STYLES[0];
}

export const SHELF_EDGE_DECORATIONS: Array<{
  id: ShelfEdgeDecorationId;
  name: string;
}> = [
  { id: 'none', name: 'None' },
  { id: 'warm_lights', name: 'Warm lights' },
  { id: 'vines', name: 'Trailing vines' },
  { id: 'autumn_leaves', name: 'Autumn leaves' },
  { id: 'pumpkins', name: 'Pumpkins' },
];

export type ShelfCatalogCategory = 'OBJECTS' | 'PLANTS' | 'COSTUMES';

export interface ShelfCatalogItem {
  key: string;
  label: string;
  category: 'OBJECTS' | 'PLANTS';
  badge?: string;
}

export const SHELF_OBJECTS: ShelfCatalogItem[] = [
  { key: 'cat', label: 'Cozy Cat', category: 'OBJECTS' },
  { key: 'lantern', label: 'Reading lantern', category: 'OBJECTS' },
  { key: 'mug', label: 'Reading mug', category: 'OBJECTS' },
  { key: 'hourglass', label: 'Hourglass', category: 'OBJECTS' },
  { key: 'clock', label: 'Vintage clock', category: 'OBJECTS' },
  { key: 'globe', label: 'Globe', category: 'OBJECTS' },
  { key: 'telescope', label: 'Mini telescope', category: 'OBJECTS' },
  { key: 'candle', label: 'Scented candle', category: 'OBJECTS' },
  { key: 'carved_pumpkin', label: 'Carved pumpkin', category: 'OBJECTS', badge: 'Seasonal' },
  { key: 'ghost', label: 'Little ghost', category: 'OBJECTS', badge: 'Seasonal' },
  { key: 'witch_hat', label: "Witch's hat", category: 'OBJECTS', badge: 'Seasonal' },
  { key: 'bloo', label: 'Bloo Buddy', category: 'OBJECTS' },
];

export const SHELF_PLANTS: ShelfCatalogItem[] = [
  { key: 'rubber_plant', label: 'Rubber plant', category: 'PLANTS' },
  { key: 'monstera', label: 'Monstera', category: 'PLANTS' },
  { key: 'vase', label: 'Olive vase', category: 'PLANTS' },
  { key: 'succulent', label: 'Succulent', category: 'PLANTS' },
  { key: 'cactus', label: 'Mini cactus', category: 'PLANTS' },
  { key: 'ivy', label: 'Trailing ivy', category: 'PLANTS' },
];

export const MASCOT_COSTUMES: Array<{
  id: MascotCostumeId;
  label: string;
  badge?: string;
}> = [
  { id: 'none', label: 'Classic Bloo' },
  { id: 'wizard_hat', label: 'Wizard hat' },
  { id: 'witch_hat', label: "Witch's hat", badge: 'Seasonal' },
  { id: 'santa_hat', label: 'Winter hat', badge: 'Seasonal' },
  { id: 'reading_glasses', label: 'Smart glasses' },
  { id: 'flower_crown', label: 'Flower crown' },
  { id: 'crown', label: 'Royal crown' },
];

export const ShelfWallpaper = React.memo(function ShelfWallpaper({ styleId }: { styleId: ShelfStyleId }) {
  const meta = getShelfStyle(styleId);

  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: meta.bgBase }]}>
      <Svg width="100%" height="100%" viewBox="0 0 400 880" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="wallGrad" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor={meta.bgAccent} />
            <Stop offset="35%" stopColor={meta.bgBase} />
            <Stop offset="100%" stopColor={meta.bgAccent} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="880" fill="url(#wallGrad)" />

        {(meta.textureKind === 'wood_blue' || meta.textureKind === 'wood_oak') && (
          <G opacity={meta.textureKind === 'wood_blue' ? 0.34 : 0.45}>
            {Array.from({ length: 24 }, (_, idx) => {
              const y = idx * 38 + 14;
              const wave = idx % 2 === 0 ? 7 : -7;
              return (
                <G key={idx}>
                  <Line
                    x1="0"
                    y1={y}
                    x2="400"
                    y2={y}
                    stroke={meta.grainColor}
                    strokeWidth="1.2"
                    opacity={0.45}
                  />
                  <Path
                    d={`M 0 ${y + 16} Q 110 ${y + 16 + wave}, 210 ${y + 15} T 400 ${y + 17}`}
                    fill="none"
                    stroke={meta.grainColor}
                    strokeWidth="0.9"
                    opacity={0.6}
                  />
                  <Path
                    d={`M 0 ${y + 27} Q 150 ${y + 27 - wave}, 280 ${y + 28} T 400 ${y + 26}`}
                    fill="none"
                    stroke={meta.grainColor}
                    strokeWidth="0.7"
                    opacity={0.4}
                  />
                </G>
              );
            })}
          </G>
        )}

        {meta.textureKind === 'tweed' && (
          <G opacity={0.35}>
            {Array.from({ length: 44 }, (_, i) => (
              <Line
                key={`h-${i}`}
                x1="0"
                y1={i * 20}
                x2="400"
                y2={i * 20}
                stroke={meta.grainColor}
                strokeWidth="1"
                strokeDasharray="4,3"
              />
            ))}
            {Array.from({ length: 28 }, (_, i) => (
              <Line
                key={`v-${i}`}
                x1={i * 15}
                y1="0"
                x2={i * 15}
                y2="880"
                stroke={meta.grainColor}
                strokeWidth="0.9"
                strokeDasharray="3,4"
              />
            ))}
          </G>
        )}

        {meta.textureKind === 'clean_white' && (
          <G opacity={0.45}>
            {Array.from({ length: 12 }, (_, i) => (
              <Line
                key={`w-${i}`}
                x1={i * 36}
                y1="0"
                x2={i * 36}
                y2="880"
                stroke={meta.grainColor}
                strokeWidth="0.8"
              />
            ))}
          </G>
        )}
      </Svg>
    </View>
  );
});

export const ShelfEdgeDecorationOverlay = React.memo(function ShelfEdgeDecorationOverlay({
  decoration,
  plankWidth = 400,
}: {
  decoration: ShelfEdgeDecorationId;
  plankWidth?: number;
}) {
  if (decoration === 'none') return null;

  if (decoration === 'warm_lights') {
    const bulbPositions = [22, 54, 88, 124, 160, 196, 232, 268, 304, 340, 376];
    return (
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 8,
          right: 8,
          bottom: -10,
          height: 28,
          zIndex: 8,
        }}
      >
        <Svg width="100%" height="28" viewBox={`0 0 ${plankWidth} 28`} preserveAspectRatio="none">
          <Path
            d={`M 0 4 Q 38 16, 72 6 T 144 6 T 216 6 T 288 6 T 360 6 T ${plankWidth} 6`}
            fill="none"
            stroke="#2B2118"
            strokeWidth="1.6"
          />
          {bulbPositions.map((bx, i) => {
            const by = i % 2 === 0 ? 11 : 14;
            return (
              <G key={bx}>
                <Circle cx={bx} cy={by} r={8} fill="#FFE082" opacity={0.28} />
                <Circle cx={bx} cy={by} r={4.5} fill="#FFCA28" opacity={0.6} />
                <Circle cx={bx} cy={by} r={2.6} fill="#FFF8E1" />
              </G>
            );
          })}
        </Svg>
      </View>
    );
  }

  if (decoration === 'autumn_leaves') {
    return (
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 14,
          right: 14,
          bottom: 13,
          height: 36,
          zIndex: 8,
        }}
      >
        <Svg width="100%" height="36" viewBox="0 0 400 36" preserveAspectRatio="xMidYMax meet">
          {/* Left cluster */}
          <G transform="translate(8, 6)">
            <Path
              d="M16 28 L14 20 L4 18 L10 12 L4 6 L14 8 L18 0 L22 8 L32 6 L26 12 L32 18 L22 20 Z"
              fill="#E65100"
            />
            <Path d="M18 4 L18 28" stroke="#BF360C" strokeWidth="1.2" />
            <Path
              d="M32 28 C26 22, 28 12, 38 10 C42 18, 40 25, 32 28 Z"
              fill="#FBC02D"
            />
          </G>
          {/* Right leaf accent */}
          <G transform="translate(342, 10)">
            <Path
              d="M14 24 C6 20, 8 8, 22 4 C28 12, 24 22, 14 24 Z"
              fill="#EF6C00"
            />
            <Path
              d="M28 24 C22 20, 24 10, 36 8 C40 16, 36 22, 28 24 Z"
              fill="#FDD835"
            />
          </G>
        </Svg>
      </View>
    );
  }

  if (decoration === 'pumpkins') {
    return (
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 14,
          right: 14,
          bottom: 13,
          height: 38,
          zIndex: 8,
        }}
      >
        <Svg width="100%" height="38" viewBox="0 0 400 38" preserveAspectRatio="xMaxYMax meet">
          <G transform="translate(324, 4)">
            {/* Orange pumpkin */}
            <Path d="M22 6 C23 2, 26 2, 27 6" stroke="#5D4037" strokeWidth="3" strokeLinecap="round" />
            <Ellipse cx="24" cy="20" rx="18" ry="13" fill="#EF6C00" />
            <Ellipse cx="24" cy="20" rx="11" ry="13" fill="#FB8C00" />
            <Ellipse cx="24" cy="20" rx="5.5" ry="13" fill="#FFA726" />
            {/* Small white pumpkin */}
            <Path d="M48 14 C49 11, 51 11, 52 14" stroke="#6D4C41" strokeWidth="2.4" strokeLinecap="round" />
            <Ellipse cx="50" cy="24" rx="12" ry="9" fill="#EAE6DF" />
            <Ellipse cx="50" cy="24" rx="6" ry="9" fill="#F8F6F2" />
          </G>
        </Svg>
      </View>
    );
  }

  if (decoration === 'vines') {
    return (
      <View
        pointerEvents="none"
        style={{
          position: 'absolute',
          left: 6,
          right: 6,
          bottom: -14,
          height: 36,
          zIndex: 8,
        }}
      >
        <Svg width="100%" height="36" viewBox="0 0 400 36" preserveAspectRatio="none">
          {/* Draping vine stems */}
          <Path
            d="M 10 8 Q 48 24, 90 12 T 174 14 T 264 12 T 346 22 Q 374 28, 392 14"
            fill="none"
            stroke="#365A32"
            strokeWidth="2.2"
          />
          <Path
            d="M 28 12 Q 34 26, 26 34 M 156 14 Q 162 27, 152 33 M 310 15 Q 320 28, 312 34"
            fill="none"
            stroke="#3E6839"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {[
            [24, 15, -22, '#5E8A47'],
            [42, 18, 20, '#4B7439'],
            [26, 28, -14, '#709C56'],
            [74, 15, -18, '#558140'],
            [112, 13, 18, '#6B9952'],
            [156, 21, -24, '#4B7439'],
            [164, 28, 16, '#709C56'],
            [208, 13, -15, '#5E8A47'],
            [248, 13, 22, '#4B7439'],
            [288, 16, -20, '#6B9952'],
            [314, 24, 18, '#558140'],
            [312, 31, -12, '#709C56'],
            [354, 21, -22, '#4B7439'],
            [376, 17, 16, '#6B9952'],
          ].map(([cx, cy, rot, fill], i) => (
            <G key={i} transform={`translate(${cx}, ${cy}) rotate(${rot})`}>
              <Path d="M0 0 C5 -5, 11 -3, 12 1 C8 5, 3 4, 0 0 Z" fill={String(fill)} />
              <Path d="M1 0 L9 1" stroke="#2F4D2B" strokeWidth="0.8" />
            </G>
          ))}
        </Svg>
      </View>
    );
  }

  return null;
});

export const BlooMascotSvg = React.memo(function BlooMascotSvg({
  size = 80,
  costume = 'none',
}: {
  size?: number;
  costume?: MascotCostumeId;
}) {
  return (
    <Svg width={size} height={size * 1.05} viewBox="0 0 96 102">
      {/* Feet */}
      <Ellipse cx="34" cy="92" rx="10" ry="5" fill="#1C9BD8" />
      <Ellipse cx="62" cy="92" rx="10" ry="5" fill="#1C9BD8" />
      {/* Little ears/nubs */}
      <Circle cx="24" cy="36" r="10" fill="#22AEEF" />
      <Circle cx="72" cy="36" r="10" fill="#22AEEF" />
      {/* Main round body */}
      <Rect x="14" y="26" width="68" height="64" rx="31" fill="#29B6F6" />
      {/* Soft belly highlight */}
      <Ellipse cx="48" cy="64" rx="22" ry="18" fill="#4FC3F7" opacity={0.45} />
      {/* Blush */}
      <Ellipse cx="29" cy="62" rx="5" ry="3" fill="#FF8AB8" opacity={0.55} />
      <Ellipse cx="67" cy="62" rx="5" ry="3" fill="#FF8AB8" opacity={0.55} />
      {/* Eyes */}
      <Circle cx="36" cy="54" r="4.3" fill="#121820" />
      <Circle cx="60" cy="54" r="4.3" fill="#121820" />
      <Circle cx="34.6" cy="52.6" r="1.4" fill="#FFF" />
      <Circle cx="58.6" cy="52.6" r="1.4" fill="#FFF" />
      {/* Smile */}
      <Path
        d="M42 61 Q48 68 54 61"
        fill="none"
        stroke="#121820"
        strokeWidth="3"
        strokeLinecap="round"
      />

      {/* Costumes */}
      {costume === 'reading_glasses' && (
        <G>
          <Circle cx="36" cy="54" r="9" fill="none" stroke="#1E293B" strokeWidth="2.5" />
          <Circle cx="60" cy="54" r="9" fill="none" stroke="#1E293B" strokeWidth="2.5" />
          <Line x1="45" y1="54" x2="51" y2="54" stroke="#1E293B" strokeWidth="2.5" />
        </G>
      )}
      {costume === 'wizard_hat' && (
        <G>
          <Path d="M22 30 L48 2 L74 30 Z" fill="#3949AB" />
          <Ellipse cx="48" cy="31" rx="30" ry="6" fill="#283593" />
          <Polygon points="48,11 50,16 55,16 51,19 52,24 48,21 44,24 45,19 41,16 46,16" fill="#FFD54F" />
        </G>
      )}
      {costume === 'witch_hat' && (
        <G>
          <Path d="M24 30 L45 4 L58 14 L72 30 Z" fill="#5E35B1" />
          <Ellipse cx="48" cy="31" rx="31" ry="6" fill="#4527A0" />
          <Rect x="34" y="24" width="28" height="4" fill="#FFB300" />
        </G>
      )}
      {costume === 'santa_hat' && (
        <G>
          <Path d="M22 30 Q42 4 68 18 L74 30 Z" fill="#E53935" />
          <Rect x="20" y="26" width="56" height="8" rx="4" fill="#FFF" />
          <Circle cx="72" cy="18" r="6" fill="#FFF" />
        </G>
      )}
      {costume === 'flower_crown' && (
        <G>
          <Circle cx="30" cy="27" r="6" fill="#FF80AB" />
          <Circle cx="30" cy="27" r="2.2" fill="#FFF59D" />
          <Circle cx="48" cy="24" r="7" fill="#FFD54F" />
          <Circle cx="48" cy="24" r="2.6" fill="#FF8A65" />
          <Circle cx="66" cy="27" r="6" fill="#81D4FA" />
          <Circle cx="66" cy="27" r="2.2" fill="#FFF59D" />
        </G>
      )}
      {costume === 'crown' && (
        <G>
          <Polygon points="28,28 32,12 42,21 48,9 54,21 64,12 68,28" fill="#FFD54F" stroke="#F9A825" strokeWidth="1.5" />
          <Circle cx="48" cy="18" r="2.5" fill="#EC407A" />
        </G>
      )}
    </Svg>
  );
});

export const ShelfItemIllustration = React.memo(function ShelfItemIllustration({
  itemKey,
  size = 76,
  costume = 'none',
}: {
  itemKey: string;
  size?: number;
  costume?: MascotCostumeId;
}) {
  if (itemKey === 'bloo' || itemKey.startsWith('bloo:')) {
    const explicitCostume = itemKey.startsWith('bloo:')
      ? (itemKey.slice(5) as MascotCostumeId)
      : costume;
    return <BlooMascotSvg size={size} costume={explicitCostume || 'none'} />;
  }

  switch (itemKey) {
    case 'cat':
      return (
        <Svg width={size} height={size * 1.1} viewBox="0 0 80 88">
          <Polygon points="20,24 24,6 36,18" fill="#F6E5C8" />
          <Polygon points="60,24 56,6 44,18" fill="#F6E5C8" />
          <Polygon points="23,21 25,11 33,18" fill="#E8B9A6" />
          <Polygon points="57,21 55,11 47,18" fill="#E8B9A6" />
          <Ellipse cx="40" cy="60" rx="22" ry="22" fill="#F6E5C8" />
          <Ellipse cx="40" cy="62" rx="14" ry="16" fill="#FFF4E0" />
          <Circle cx="40" cy="30" r="18" fill="#F6E5C8" />
          <Path d="M25 43 Q40 48 55 43" fill="none" stroke="#809A7B" strokeWidth="4.5" strokeLinecap="round" />
          <Circle cx="33" cy="28" r="2.4" fill="#2D231B" />
          <Circle cx="47" cy="28" r="2.4" fill="#2D231B" />
          <Polygon points="38,32 42,32 40,35" fill="#3E2723" />
          <Path d="M35 37 Q38 39 40 36 Q42 39 45 37" fill="none" stroke="#3E2723" strokeWidth="1.6" strokeLinecap="round" />
          <Path d="M56 76 Q72 74 68 58" fill="none" stroke="#EAD2AC" strokeWidth="6" strokeLinecap="round" />
        </Svg>
      );

    case 'rubber_plant':
    case 'plant':
      return (
        <Svg width={size} height={size * 1.18} viewBox="0 0 80 94">
          <Path d="M40 58 C24 52, 16 36, 20 26 C30 28, 38 42, 40 58 Z" fill="#2E6B3E" />
          <Path d="M40 58 C56 52, 64 36, 60 26 C50 28, 42 42, 40 58 Z" fill="#255A33" />
          <Path d="M40 54 C24 38, 12 24, 18 12 C32 14, 40 32, 40 54 Z" fill="#388E3C" />
          <Path d="M40 54 C56 38, 68 24, 62 12 C48 14, 40 32, 40 54 Z" fill="#2E7D32" />
          <Path d="M40 44 C38 24, 38 14, 42 10 C46 14, 44 28, 40 44 Z" fill="#EF5350" />
          <Polygon points="22,56 58,56 53,88 27,88" fill="#DF6E3D" />
          <Rect x="19" y="54" width="42" height="8" rx="3" fill="#ED7E4B" />
        </Svg>
      );

    case 'monstera':
      return (
        <Svg width={size} height={size * 1.15} viewBox="0 0 80 92">
          <Path d="M38 56 C18 46, 10 26, 22 14 C36 16, 40 36, 38 56 Z" fill="#2E7D32" />
          <Path d="M42 56 C62 46, 70 26, 58 14 C44 16, 40 36, 42 56 Z" fill="#1B5E20" />
          <Circle cx="40" cy="30" r="14" fill="#43A047" />
          <Rect x="24" y="56" width="32" height="30" rx="6" fill="#F2EFE9" />
          <Rect x="22" y="54" width="36" height="6" rx="3" fill="#FFF" />
        </Svg>
      );

    case 'lantern':
      return (
        <Svg width={size} height={size * 1.15} viewBox="0 0 80 92">
          <Path d="M30 16 Q40 4 50 16" fill="none" stroke="#4F7768" strokeWidth="3.5" />
          <Polygon points="24,24 56,24 50,16 30,16" fill="#5D8A79" />
          <Rect x="24" y="24" width="32" height="50" rx="4" fill="#70A18E" />
          <Rect x="29" y="30" width="22" height="38" rx="2" fill="#FFF4D2" />
          <Ellipse cx="40" cy="52" rx="4" ry="8" fill="#FFB300" />
          <Rect x="36" y="58" width="8" height="10" fill="#EFEFEF" />
          <Rect x="20" y="74" width="40" height="8" rx="3" fill="#4F7768" />
        </Svg>
      );

    case 'mug':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80">
          <Path d="M56 34 C68 34, 68 56, 56 56" fill="none" stroke="#E07A6B" strokeWidth="6" strokeLinecap="round" />
          <Rect x="20" y="24" width="38" height="44" rx="10" fill="#E68375" />
          <Ellipse cx="39" cy="24" rx="19" ry="5" fill="#C96456" />
          <Line x1="42" y1="24" x2="45" y2="44" stroke="#FFF" strokeWidth="1.5" />
          <Rect x="41" y="42" width="9" height="11" rx="2" fill="#F6F2E9" />
          <Path d="M44 47 L47 45 L46 49 Z" fill="#66BB6A" />
        </Svg>
      );

    case 'hourglass':
      return (
        <Svg width={size} height={size * 1.1} viewBox="0 0 80 88">
          <Rect x="20" y="10" width="40" height="7" rx="3" fill="#8D5B34" />
          <Rect x="20" y="71" width="40" height="7" rx="3" fill="#8D5B34" />
          <Line x1="25" y1="17" x2="25" y2="71" stroke="#A16E44" strokeWidth="3.5" />
          <Line x1="55" y1="17" x2="55" y2="71" stroke="#A16E44" strokeWidth="3.5" />
          <Path d="M29 17 L51 17 L40 44 Z" fill="#E1F5FE" />
          <Path d="M29 71 L51 71 L40 44 Z" fill="#E1F5FE" />
          <Polygon points="32,71 48,71 40,56" fill="#FFD54F" />
          <Polygon points="34,26 46,26 40,40" fill="#FFD54F" />
        </Svg>
      );

    case 'clock':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80">
          <Path d="M16 66 L16 38 C16 18, 64 18, 64 38 L64 66 Z" fill="#8D5B34" />
          <Rect x="12" y="64" width="56" height="8" rx="3" fill="#6D4322" />
          <Circle cx="40" cy="42" r="16" fill="#FFF8E7" stroke="#C59B6D" strokeWidth="2.5" />
          <Line x1="40" y1="42" x2="40" y2="31" stroke="#3E2723" strokeWidth="2.4" strokeLinecap="round" />
          <Line x1="40" y1="42" x2="49" y2="45" stroke="#3E2723" strokeWidth="2" strokeLinecap="round" />
        </Svg>
      );

    case 'globe':
      return (
        <Svg width={size} height={size * 1.1} viewBox="0 0 80 88">
          <Path d="M40 12 A24 24 0 0 1 40 60" fill="none" stroke="#C69249" strokeWidth="4" />
          <Circle cx="40" cy="36" r="19" fill="#4FC3F7" />
          <Path d="M29 28 Q37 22 44 30 Q40 40 31 38 Z" fill="#66BB6A" />
          <Path d="M44 38 Q53 36 53 46 Q46 50 42 44 Z" fill="#66BB6A" />
          <Rect x="37" y="60" width="6" height="12" fill="#8D5B34" />
          <Rect x="24" y="72" width="32" height="7" rx="3" fill="#6D4322" />
        </Svg>
      );

    case 'telescope':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80">
          <Line x1="40" y1="44" x2="24" y2="74" stroke="#6D4C41" strokeWidth="4" strokeLinecap="round" />
          <Line x1="40" y1="44" x2="40" y2="74" stroke="#5D4037" strokeWidth="4" strokeLinecap="round" />
          <Line x1="40" y1="44" x2="56" y2="74" stroke="#6D4C41" strokeWidth="4" strokeLinecap="round" />
          <Polygon points="14,34 62,20 65,30 17,42" fill="#D4A64A" />
          <Circle cx="64" cy="25" r="5" fill="#81D4FA" stroke="#B78934" strokeWidth="2" />
        </Svg>
      );

    case 'candle':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80">
          <Ellipse cx="40" cy="18" rx="4" ry="8" fill="#FFB300" />
          <Ellipse cx="40" cy="20" rx="2" ry="4" fill="#FFF8E1" />
          <Rect x="22" y="30" width="36" height="40" rx="8" fill="#E67028" />
          <Ellipse cx="40" cy="30" rx="18" ry="5" fill="#FBE9E7" />
          <Path d="M35 50 Q42 42 46 50 Q42 58 35 50 Z" fill="#66BB6A" />
        </Svg>
      );

    case 'carved_pumpkin':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80">
          <Path d="M37 22 Q40 12 45 14" fill="none" stroke="#5D4037" strokeWidth="4" strokeLinecap="round" />
          <Ellipse cx="40" cy="48" rx="25" ry="20" fill="#EF6C00" />
          <Ellipse cx="40" cy="48" rx="15" ry="20" fill="#FB8C00" />
          <Polygon points="28,42 35,44 31,37" fill="#FFE082" />
          <Polygon points="52,42 45,44 49,37" fill="#FFE082" />
          <Path d="M28 54 Q40 64 52 54 L48 58 L40 55 L32 58 Z" fill="#FFE082" />
        </Svg>
      );

    case 'ghost':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80">
          <Path
            d="M22 68 L22 36 C22 18, 58 18, 58 36 L58 68 L51 62 L44 68 L40 62 L36 68 L29 62 Z"
            fill="#F5F5F5"
          />
          <Circle cx="33" cy="38" r="3" fill="#263238" />
          <Circle cx="47" cy="38" r="3" fill="#263238" />
          <Ellipse cx="40" cy="46" rx="3" ry="4" fill="#263238" />
        </Svg>
      );

    case 'witch_hat':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80">
          <Path d="M22 56 L42 14 L56 26 L58 56 Z" fill="#6A3E98" />
          <Ellipse cx="40" cy="58" rx="28" ry="8" fill="#512B78" />
          <Rect x="25" y="48" width="30" height="5" fill="#FBC02D" />
        </Svg>
      );

    case 'vase':
      return (
        <Svg width={size} height={size * 1.1} viewBox="0 0 80 88">
          <Path d="M36 28 L30 12 M40 28 L40 8 M44 28 L50 14" stroke="#558B2F" strokeWidth="2.5" />
          <Circle cx="30" cy="12" r="4" fill="#FFF176" />
          <Circle cx="40" cy="8" r="4.5" fill="#FF8A80" />
          <Circle cx="50" cy="14" r="4" fill="#B39DDB" />
          <Path d="M32 28 L48 28 C58 46, 56 76, 40 78 C24 76, 22 46, 32 28 Z" fill="#7D9668" />
          <Path d="M27 56 Q40 60 53 56" fill="none" stroke="#EDE7D9" strokeWidth="4" />
        </Svg>
      );

    case 'succulent':
      return (
        <Svg width={size} height={size} viewBox="0 0 80 80">
          <Ellipse cx="28" cy="40" rx="10" ry="7" fill="#66BB6A" />
          <Ellipse cx="52" cy="40" rx="10" ry="7" fill="#66BB6A" />
          <Ellipse cx="40" cy="34" rx="10" ry="12" fill="#81C784" />
          <Polygon points="24,48 56,48 51,72 29,72" fill="#90CAF9" />
        </Svg>
      );

    case 'cactus':
      return (
        <Svg width={size} height={size * 1.1} viewBox="0 0 80 88">
          <Rect x="32" y="18" width="16" height="42" rx="8" fill="#43A047" />
          <Path d="M32 38 L22 38 L22 26" fill="none" stroke="#43A047" strokeWidth="8" strokeLinecap="round" />
          <Path d="M48 34 L58 34 L58 24" fill="none" stroke="#43A047" strokeWidth="8" strokeLinecap="round" />
          <Polygon points="24,56 56,56 52,80 28,80" fill="#E07A5F" />
        </Svg>
      );

    case 'ivy':
      return (
        <Svg width={size} height={size * 1.1} viewBox="0 0 80 88">
          <Polygon points="24,34 56,34 52,62 28,62" fill="#EFEBE9" />
          <Circle cx="30" cy="30" r="8" fill="#43A047" />
          <Circle cx="42" cy="26" r="9" fill="#2E7D32" />
          <Circle cx="52" cy="32" r="8" fill="#66BB6A" />
          <Path d="M26 36 Q18 54 22 72" fill="none" stroke="#2E7D32" strokeWidth="3" />
          <Circle cx="20" cy="54" r="5" fill="#66BB6A" />
          <Circle cx="22" cy="70" r="5" fill="#43A047" />
        </Svg>
      );

    default:
      return <BlooMascotSvg size={size} costume={costume} />;
  }
});

export function ShelfStyleThumbnail({ styleMeta }: { styleMeta: ShelfStyleMeta }) {
  return (
    <View style={{ width: '100%', height: 74, borderRadius: 12, overflow: 'hidden' }}>
      <Svg width="100%" height="100%" viewBox="0 0 120 74" preserveAspectRatio="none">
        <Rect x="0" y="0" width="120" height="74" fill={styleMeta.bgBase} />
        {styleMeta.textureKind !== 'clean_white' && (
          <G opacity={0.35}>
            <Line x1="0" y1="16" x2="120" y2="16" stroke={styleMeta.grainColor} strokeWidth="1" />
            <Line x1="0" y1="34" x2="120" y2="34" stroke={styleMeta.grainColor} strokeWidth="1" />
            <Line x1="0" y1="50" x2="120" y2="50" stroke={styleMeta.grainColor} strokeWidth="1" />
          </G>
        )}
        {/* Mini stylized books */}
        <Rect x="22" y="24" width="11" height="30" rx="1.5" fill="#F2EBD9" />
        <Rect x="35" y="18" width="12" height="36" rx="1.5" fill="#D46B48" />
        <Rect x="49" y="22" width="11" height="32" rx="1.5" fill="#6A9C89" />
        <Rect x="62" y="16" width="12" height="38" rx="1.5" fill="#E3B252" />
        {/* Plank */}
        <Rect x="0" y="54" width="120" height="5" fill={styleMeta.plankTop} />
        <Rect x="0" y="59" width="120" height="7" fill={styleMeta.plankFront} />
      </Svg>
    </View>
  );
}

export function EdgeDecorationThumbnail({
  decoration,
}: {
  decoration: ShelfEdgeDecorationId;
}) {
  return (
    <View style={{ width: '100%', height: 74, borderRadius: 12, overflow: 'hidden' }}>
      <Svg width="100%" height="100%" viewBox="0 0 120 74" preserveAspectRatio="none">
        <Rect x="0" y="0" width="120" height="74" fill="#16688B" />
        <Line x1="0" y1="18" x2="120" y2="18" stroke="#0E4B66" strokeWidth="1" opacity={0.4} />
        <Line x1="0" y1="38" x2="120" y2="38" stroke="#0E4B66" strokeWidth="1" opacity={0.4} />
        <Rect x="0" y="50" width="120" height="5" fill="#F8A9C4" />
        <Rect x="0" y="55" width="120" height="6" fill="#EC739E" />
        {decoration === 'warm_lights' && (
          <G>
            <Path d="M0 53 Q30 62 60 54 T120 54" fill="none" stroke="#221A12" strokeWidth="1.5" />
            {[16, 40, 64, 88, 108].map((x) => (
              <G key={x}>
                <Circle cx={x} cy={58} r="5.5" fill="#FFE082" opacity={0.35} />
                <Circle cx={x} cy={58} r="2.6" fill="#FFF8E1" />
              </G>
            ))}
          </G>
        )}
        {decoration === 'autumn_leaves' && (
          <G transform="translate(14, 18)">
            <Path d="M18 32 L15 22 L4 20 L10 13 L4 7 L15 9 L20 0 L25 9 L36 7 L30 13 L36 20 L25 22 Z" fill="#E65100" />
            <Path d="M38 32 C30 25, 34 14, 48 12 C52 20, 48 28, 38 32 Z" fill="#FDD835" />
          </G>
        )}
        {decoration === 'pumpkins' && (
          <G transform="translate(36, 16)">
            <Ellipse cx="24" cy="24" rx="16" ry="12" fill="#EF6C00" />
            <Ellipse cx="24" cy="24" rx="9" ry="12" fill="#FB8C00" />
            <Ellipse cx="46" cy="28" rx="10" ry="8" fill="#F5F3EE" />
          </G>
        )}
        {decoration === 'vines' && (
          <G>
            <Path d="M4 51 Q30 62 60 53 T116 54" fill="none" stroke="#365A32" strokeWidth="1.8" />
            {[
              [14, 54],
              [28, 57],
              [46, 55],
              [70, 56],
              [92, 55],
              [106, 58],
            ].map(([x, y], i) => (
              <Path
                key={i}
                d={`M${x} ${y} C${x + 4} ${y - 5}, ${x + 10} ${y - 3}, ${x + 11} ${y + 1} C${x + 7} ${y + 4}, ${x + 2} ${y + 4}, ${x} ${y} Z`}
                fill={i % 2 === 0 ? '#5E8A47' : '#709C56'}
              />
            ))}
          </G>
        )}
      </Svg>
    </View>
  );
}
