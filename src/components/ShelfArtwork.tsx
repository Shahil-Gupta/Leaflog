import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, {
  Circle,
  Defs,
  Ellipse,
  G,
  Line,
  LinearGradient,
  Path,
  Polygon,
  RadialGradient,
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
  textureKind: 'wood_blue' | 'wood_oak' | 'tweed' | 'clean_white' | 'walnut_cabinet';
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
  {
    id: 'walnut_hd',
    name: 'Walnut HD',
    bgBase: '#28170E',
    bgAccent: '#1A0E08',
    grainColor: '#150B06',
    plankTop: '#6A4129',
    plankFront: '#462917',
    plankShadow: 'rgba(8, 4, 2, 0.72)',
    isLightBg: false,
    textureKind: 'walnut_cabinet',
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
  { id: 'spotlights_hd', name: 'Spotlights HD' },
];

export type ShelfCatalogCategory = 'OBJECTS' | 'PLANTS' | 'COSTUMES';

export interface ShelfCatalogItem {
  key: string;
  label: string;
  category: 'OBJECTS' | 'PLANTS';
  badge?: string;
}

export const HD_SHELF_ITEM_KEYS = new Set([
  'cat_hd',
  'black_cat_hd',
  'orange_cat_hd',
  'lantern_hd',
  'mug_hd',
  'hourglass_hd',
  'snow_globe_hd',
  'monstera_hd',
  'bonsai_hd',
]);

export function isHdShelfItem(itemKey?: string | null): boolean {
  return Boolean(itemKey && HD_SHELF_ITEM_KEYS.has(itemKey));
}

export function getShelfItemDisplaySize(
  itemKey: string,
  context: 'SHELF' | 'MODAL' | 'SNAPSHOT'
): number {
  if (!isHdShelfItem(itemKey)) {
    return context === 'MODAL' ? 56 : context === 'SNAPSHOT' ? 70 : 76;
  }
  if (context === 'MODAL') return 72;
  if (context === 'SNAPSHOT') {
    return itemKey === 'mug_hd' ? 74 : 84;
  }
  return itemKey === 'mug_hd' ? 82 : 94;
}

export const SHELF_OBJECTS: ShelfCatalogItem[] = [
  { key: 'cat_hd', label: 'Cozy Cat HD', category: 'OBJECTS', badge: 'HD' },
  { key: 'black_cat_hd', label: 'Black Cat HD', category: 'OBJECTS', badge: 'HD' },
  { key: 'orange_cat_hd', label: 'Orange Cat HD', category: 'OBJECTS', badge: 'HD' },
  { key: 'lantern_hd', label: 'Brass Lantern HD', category: 'OBJECTS', badge: 'HD' },
  { key: 'mug_hd', label: 'Autumn Mug HD', category: 'OBJECTS', badge: 'HD' },
  { key: 'hourglass_hd', label: 'Brass Hourglass HD', category: 'OBJECTS', badge: 'HD' },
  { key: 'snow_globe_hd', label: 'Snow Globe HD', category: 'OBJECTS', badge: 'HD' },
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
  { key: 'monstera_hd', label: 'Monstera HD', category: 'PLANTS', badge: 'HD' },
  { key: 'bonsai_hd', label: 'Zen Bonsai HD', category: 'PLANTS', badge: 'HD' },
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

        {meta.textureKind === 'walnut_cabinet' && (
          <G>
            <Defs>
              <LinearGradient id="walnutHdBack" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#26150C" />
                <Stop offset="16%" stopColor="#3B2214" />
                <Stop offset="55%" stopColor="#2D1A0F" />
                <Stop offset="100%" stopColor="#1E1109" />
              </LinearGradient>
              <LinearGradient id="walnutHdPillarL" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#1E1008" />
                <Stop offset="38%" stopColor="#5C3722" />
                <Stop offset="76%" stopColor="#462817" />
                <Stop offset="100%" stopColor="#2A160B" />
              </LinearGradient>
              <LinearGradient id="walnutHdPillarR" x1="1" y1="0" x2="0" y2="0">
                <Stop offset="0%" stopColor="#1E1008" />
                <Stop offset="38%" stopColor="#5C3722" />
                <Stop offset="76%" stopColor="#462817" />
                <Stop offset="100%" stopColor="#2A160B" />
              </LinearGradient>
              <LinearGradient id="walnutHdInnerShadowL" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0%" stopColor="#0D0603" stopOpacity="0.62" />
                <Stop offset="100%" stopColor="#0D0603" stopOpacity="0" />
              </LinearGradient>
              <LinearGradient id="walnutHdInnerShadowR" x1="1" y1="0" x2="0" y2="0">
                <Stop offset="0%" stopColor="#0D0603" stopOpacity="0.62" />
                <Stop offset="100%" stopColor="#0D0603" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            {/* Deep walnut backwall */}
            <Rect x="0" y="0" width="400" height="880" fill="url(#walnutHdBack)" />
            {/* Vertical paneled wood seams & grain */}
            {Array.from({ length: 10 }, (_, i) => {
              const x = i * 40 + 20;
              return (
                <G key={`wn-${i}`}>
                  <Line x1={x} y1="0" x2={x} y2="880" stroke="#160B05" strokeWidth="1.2" opacity={0.55} />
                  <Line x1={x + 1.4} y1="0" x2={x + 1.4} y2="880" stroke="#5D3924" strokeWidth="0.8" opacity={0.28} />
                </G>
              );
            })}
            {Array.from({ length: 20 }, (_, idx) => {
              const y = idx * 44 + 18;
              return (
                <Path
                  key={`wgr-${idx}`}
                  d={`M 16 ${y} Q 140 ${y + (idx % 2 === 0 ? 5 : -5)}, 270 ${y + 1} T 384 ${y}`}
                  fill="none"
                  stroke="#1B0F08"
                  strokeWidth="0.9"
                  opacity={0.38}
                />
              );
            })}
            {/* Left & Right 3D Walnut Bookcase Pillars */}
            <Rect x="16" y="136" width="16" height="744" fill="url(#walnutHdInnerShadowL)" />
            <Rect x="368" y="136" width="16" height="744" fill="url(#walnutHdInnerShadowR)" />
            <Rect x="0" y="136" width="16" height="744" fill="url(#walnutHdPillarL)" />
            <Rect x="384" y="136" width="16" height="744" fill="url(#walnutHdPillarR)" />
            <Line x1="15.5" y1="136" x2="15.5" y2="880" stroke="#7A4C30" strokeWidth="1" opacity={0.55} />
            <Line x1="384.5" y1="136" x2="384.5" y2="880" stroke="#7A4C30" strokeWidth="1" opacity={0.55} />

            {/* Left & Right Corner Trailing Ivy */}
            <G opacity={0.95}>
              <Path d="M6 12 Q20 110 10 215 Q16 280 28 335" fill="none" stroke="#2D4A1E" strokeWidth="2.2" />
              <Path d="M22 4 Q32 70 24 145" fill="none" stroke="#365A24" strokeWidth="1.6" />
              {[
                [12, 24, -20, '#5E8A36', 1.15],
                [26, 36, 18, '#7AA848', 1.1],
                [10, 56, -30, '#4A7329', 1.2],
                [28, 72, 26, '#84B552', 1.05],
                [14, 96, -15, '#68963D', 1.15],
                [28, 118, 22, '#4A7329', 1.0],
                [12, 146, -28, '#7AA848', 1.15],
                [22, 178, 14, '#5E8A36', 1.0],
                [14, 212, -20, '#84B552', 0.95],
                [20, 248, 24, '#4A7329', 0.9],
                [26, 286, -12, '#68963D', 0.85],
                [28, 322, 16, '#84B552', 0.78],
              ].map(([lx, ly, rot, col, sc], i) => (
                <G key={`ivyL-${i}`} transform={`translate(${lx}, ${ly}) rotate(${rot}) scale(${sc})`}>
                  <Path d="M0 0 C5 -7, 13 -6, 15 0 C13 6, 5 7, 0 0 Z" fill={String(col)} />
                  <Line x1="1" y1="0" x2="11" y2="0" stroke="#2B461B" strokeWidth="0.9" />
                </G>
              ))}
            </G>
            <G opacity={0.95}>
              <Path d="M394 12 Q382 105 390 205 Q384 265 374 318" fill="none" stroke="#2D4A1E" strokeWidth="2.2" />
              <Path d="M378 8 Q370 68 378 136" fill="none" stroke="#365A24" strokeWidth="1.6" />
              {[
                [386, 26, 200, '#5E8A36', 1.15],
                [372, 42, 162, '#7AA848', 1.1],
                [388, 62, 210, '#4A7329', 1.2],
                [372, 82, 154, '#84B552', 1.0],
                [386, 108, 196, '#68963D', 1.1],
                [374, 134, 160, '#4A7329', 0.95],
                [388, 164, 204, '#7AA848', 1.05],
                [380, 198, 166, '#5E8A36', 0.95],
                [386, 236, 196, '#84B552', 0.9],
                [378, 278, 158, '#4A7329', 0.85],
              ].map(([lx, ly, rot, col, sc], i) => (
                <G key={`ivyR-${i}`} transform={`translate(${lx}, ${ly}) rotate(${rot}) scale(${sc})`}>
                  <Path d="M0 0 C5 -7, 13 -6, 15 0 C13 6, 5 7, 0 0 Z" fill={String(col)} />
                  <Line x1="1" y1="0" x2="11" y2="0" stroke="#2B461B" strokeWidth="0.9" />
                </G>
              ))}
            </G>
          </G>
        )}
      </Svg>
    </View>
  );
});

export const WalnutTopCorniceSvg = React.memo(function WalnutTopCorniceSvg() {
  return (
    <View pointerEvents="none" style={{ width: '100%', height: 22 }}>
      <Svg width="100%" height="22" viewBox="0 0 400 22" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="corniceTopG" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#6E442A" />
            <Stop offset="40%" stopColor="#4A2B18" />
            <Stop offset="100%" stopColor="#26140A" />
          </LinearGradient>
          <LinearGradient id="corniceShadowG" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#0D0603" stopOpacity="0.72" />
            <Stop offset="100%" stopColor="#0D0603" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="400" height="3" fill="#7D4F32" />
        <Rect x="0" y="3" width="400" height="11" fill="url(#corniceTopG)" />
        <Line x1="0" y1="13.5" x2="400" y2="13.5" stroke="#180C05" strokeWidth="1.2" />
        <Rect x="0" y="14" width="400" height="8" fill="url(#corniceShadowG)" />
      </Svg>
    </View>
  );
});

export const WalnutPlankSvg = React.memo(function WalnutPlankSvg() {
  return (
    <View pointerEvents="none" style={{ width: '100%', height: 34 }}>
      <Svg width="100%" height="34" viewBox="0 0 400 34" preserveAspectRatio="none">
        <Defs>
          <LinearGradient id="walnutPlankTop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#3C2213" />
            <Stop offset="65%" stopColor="#6C4329" />
            <Stop offset="100%" stopColor="#855638" />
          </LinearGradient>
          <LinearGradient id="walnutPlankFront" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#623C24" />
            <Stop offset="45%" stopColor="#492B19" />
            <Stop offset="100%" stopColor="#2D190D" />
          </LinearGradient>
          <LinearGradient id="walnutPlankDrop" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#0A0402" stopOpacity="0.78" />
            <Stop offset="55%" stopColor="#0A0402" stopOpacity="0.28" />
            <Stop offset="100%" stopColor="#0A0402" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        {/* Top shelf surface */}
        <Rect x="12" y="0" width="376" height="9" fill="url(#walnutPlankTop)" />
        {/* Crisp front edge lip */}
        <Rect x="12" y="8.5" width="376" height="1.8" fill="#9A6847" opacity={0.75} />
        {/* Front walnut molding face */}
        <Rect x="12" y="10" width="376" height="12" fill="url(#walnutPlankFront)" />
        <Line x1="16" y1="15" x2="384" y2="15" stroke="#2A170B" strokeWidth="0.9" opacity={0.55} />
        <Line x1="16" y1="18.5" x2="384" y2="18.5" stroke="#784C31" strokeWidth="0.7" opacity={0.35} />
        {/* Deep underside shadow onto lower cubby */}
        <Rect x="12" y="22" width="376" height="12" fill="url(#walnutPlankDrop)" />
      </Svg>
    </View>
  );
});

export const ShelfSpotlightCeiling = React.memo(function ShelfSpotlightCeiling() {
  const spots = [78, 200, 322];
  return (
    <View
      pointerEvents="none"
      style={{
        position: 'absolute',
        top: 0,
        left: 12,
        right: 12,
        height: 145,
        zIndex: 0,
      }}
    >
      <Svg width="100%" height="145" viewBox="0 0 376 145" preserveAspectRatio="none">
        <Defs>
          <RadialGradient id="spotCeilingGlow" cx="50%" cy="6%" r="72%">
            <Stop offset="0%" stopColor="#FFF8D6" stopOpacity="0.92" />
            <Stop offset="22%" stopColor="#FFD270" stopOpacity="0.52" />
            <Stop offset="55%" stopColor="#E68A2E" stopOpacity="0.18" />
            <Stop offset="100%" stopColor="#E68A2E" stopOpacity="0" />
          </RadialGradient>
          <LinearGradient id="spotBeamCone" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0%" stopColor="#FFE394" stopOpacity="0.48" />
            <Stop offset="45%" stopColor="#F5A942" stopOpacity="0.18" />
            <Stop offset="100%" stopColor="#E68A2E" stopOpacity="0" />
          </LinearGradient>
        </Defs>
        {spots.map((cx) => (
          <G key={cx}>
            {/* Downward warm spotlight cone */}
            <Polygon
              points={`${cx - 12},2 ${cx + 12},2 ${cx + 76},145 ${cx - 76},145`}
              fill="url(#spotBeamCone)"
            />
            {/* Soft radial ambient bloom */}
            <Ellipse cx={cx} cy="34" rx="68" ry="52" fill="url(#spotCeilingGlow)" />
            {/* Recessed LED puck & bright core */}
            <Ellipse cx={cx} cy="2.5" rx="15" ry="3.5" fill="#2A170B" opacity={0.65} />
            <Ellipse cx={cx} cy="2.5" rx="11" ry="2.6" fill="#FFCA58" />
            <Ellipse cx={cx} cy="2.5" rx="6.5" ry="1.8" fill="#FFFDF2" />
          </G>
        ))}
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
  if (decoration === 'none' || decoration === 'spotlights_hd') return null;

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
    case 'cat_hd':
      return (
        <Svg width={size} height={size * 1.12} viewBox="0 0 120 134">
          <Defs>
            <RadialGradient id="catHdFur" cx="38%" cy="32%" r="68%">
              <Stop offset="0%" stopColor="#FFFDFB" />
              <Stop offset="62%" stopColor="#F5EAE0" />
              <Stop offset="100%" stopColor="#DCC9B8" />
            </RadialGradient>
            <RadialGradient id="catHdBelly" cx="50%" cy="40%" r="60%">
              <Stop offset="0%" stopColor="#FFFFFF" />
              <Stop offset="100%" stopColor="#F3E5D8" />
            </RadialGradient>
            <LinearGradient id="catHdScarf" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#E53935" />
              <Stop offset="55%" stopColor="#C62828" />
              <Stop offset="100%" stopColor="#8E1616" />
            </LinearGradient>
            <RadialGradient id="catHdBell" cx="35%" cy="30%" r="65%">
              <Stop offset="0%" stopColor="#FFF59D" />
              <Stop offset="50%" stopColor="#FBC02D" />
              <Stop offset="100%" stopColor="#B87D14" />
            </RadialGradient>
          </Defs>
          {/* Tail curling right */}
          <Path
            d="M84 114 C108 112, 114 88, 102 74 C96 68, 88 73, 92 82 C98 94, 92 103, 78 104 Z"
            fill="url(#catHdFur)"
            stroke="#D6C2B0"
            strokeWidth="1"
          />
          {/* Ears */}
          <Path d="M24 44 L24 14 Q26 9 32 13 L50 30 Z" fill="url(#catHdFur)" stroke="#DFCBB9" strokeWidth="1" />
          <Path d="M96 44 L96 14 Q94 9 88 13 L70 30 Z" fill="url(#catHdFur)" stroke="#DFCBB9" strokeWidth="1" />
          <Path d="M29 38 L29 19 L44 31 Z" fill="#F2B8B0" opacity={0.85} />
          <Path d="M91 38 L91 19 L76 31 Z" fill="#F2B8B0" opacity={0.85} />
          {/* Seated chubby body */}
          <Ellipse cx="60" cy="92" rx="34" ry="32" fill="url(#catHdFur)" />
          <Ellipse cx="60" cy="96" rx="22" ry="23" fill="url(#catHdBelly)" opacity={0.9} />
          {/* Front paws */}
          <Ellipse cx="45" cy="118" rx="9" ry="6.5" fill="#FFFDFB" stroke="#E0CEBE" strokeWidth="1" />
          <Ellipse cx="75" cy="118" rx="9" ry="6.5" fill="#FFFDFB" stroke="#E0CEBE" strokeWidth="1" />
          <Ellipse cx="60" cy="118" rx="7" ry="5" fill="#F8EFE7" />
          {/* Head */}
          <Ellipse cx="60" cy="46" rx="32" ry="26" fill="url(#catHdFur)" />
          {/* Cheek fluff & rosy blush */}
          <Ellipse cx="39" cy="53" rx="7" ry="4" fill="#F59B92" opacity={0.45} />
          <Ellipse cx="81" cy="53" rx="7" ry="4" fill="#F59B92" opacity={0.45} />
          {/* Happy closed crescent eyes */}
          <Path d="M40 44 Q46 37 52 44" fill="none" stroke="#4A342B" strokeWidth="2.6" strokeLinecap="round" />
          <Path d="M68 44 Q74 37 80 44" fill="none" stroke="#4A342B" strokeWidth="2.6" strokeLinecap="round" />
          {/* Nose & happy smile */}
          <Polygon points="57,49 63,49 60,52.5" fill="#E88D82" />
          <Path d="M53 55 Q56.5 59 60 54 Q63.5 59 67 55" fill="none" stroke="#5A4035" strokeWidth="2" strokeLinecap="round" />
          {/* Whiskers */}
          <Line x1="25" y1="48" x2="36" y2="50" stroke="#C5B2A1" strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="24" y1="54" x2="35" y2="54" stroke="#C5B2A1" strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="84" y1="50" x2="95" y2="48" stroke="#C5B2A1" strokeWidth="1.2" strokeLinecap="round" />
          <Line x1="85" y1="54" x2="96" y2="54" stroke="#C5B2A1" strokeWidth="1.2" strokeLinecap="round" />
          {/* Red knitted scarf */}
          <Path d="M34 65 Q60 76 86 65 C90 73 86 79 80 80 Q60 88 40 80 C34 79 30 73 34 65 Z" fill="url(#catHdScarf)" />
          {/* Scarf dangling tail */}
          <Path d="M41 76 L37 97 Q43 101 50 97 L51 79 Z" fill="url(#catHdScarf)" />
          <Line x1="39" y1="84" x2="49" y2="85" stroke="#EF9A9A" strokeWidth="1.2" opacity={0.45} />
          <Line x1="38" y1="90" x2="49" y2="91" stroke="#EF9A9A" strokeWidth="1.2" opacity={0.45} />
          {/* Gold collar bell */}
          <Circle cx="60" cy="83" r="6" fill="url(#catHdBell)" stroke="#9C6A10" strokeWidth="0.9" />
          <Circle cx="58.2" cy="81" r="1.6" fill="#FFFDE7" opacity={0.9} />
          <Line x1="57" y1="85" x2="63" y2="85" stroke="#6D4508" strokeWidth="1.2" strokeLinecap="round" />
        </Svg>
      );

    case 'black_cat_hd':
      return (
        <Image
          source={require('../../assets/shelf-hd/black_cat_hd.png')}
          style={{
            width: size,
            height: size < 80 ? 76 : size * 1.18,
          }}
          resizeMode="contain"
        />
      );

    case 'orange_cat_hd':
      return (
        <Image
          source={require('../../assets/shelf-hd/orange_cat_hd.png')}
          style={{
            width: size,
            height: size < 80 ? 76 : size * 1.18,
          }}
          resizeMode="contain"
        />
      );

    case 'lantern_hd':
      return (
        <Svg width={size} height={size * 1.15} viewBox="0 0 120 138">
          <Defs>
            <LinearGradient id="lanHdBrass" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#6E491F" />
              <Stop offset="28%" stopColor="#D8A756" />
              <Stop offset="52%" stopColor="#FFE19C" />
              <Stop offset="78%" stopColor="#B57E34" />
              <Stop offset="100%" stopColor="#5C3B16" />
            </LinearGradient>
            <RadialGradient id="lanHdGlow" cx="50%" cy="55%" r="55%">
              <Stop offset="0%" stopColor="#FFFFFF" />
              <Stop offset="32%" stopColor="#FFF0A8" />
              <Stop offset="68%" stopColor="#FFB74D" />
              <Stop offset="100%" stopColor="#E65100" />
            </RadialGradient>
            <RadialGradient id="lanHdAura" cx="50%" cy="55%" r="50%">
              <Stop offset="0%" stopColor="#FFE082" stopOpacity="0.65" />
              <Stop offset="100%" stopColor="#FF8F00" stopOpacity="0" />
            </RadialGradient>
          </Defs>
          {/* Ambient warm glow behind glass */}
          <Circle cx="60" cy="78" r="46" fill="url(#lanHdAura)" />
          {/* Top hanging ring */}
          <Circle cx="60" cy="17" r="9.5" fill="none" stroke="url(#lanHdBrass)" strokeWidth="4" />
          <Circle cx="60" cy="26" r="4" fill="url(#lanHdBrass)" />
          {/* Finial & stepped dome */}
          <Path d="M44 33 Q60 22 76 33 Z" fill="url(#lanHdBrass)" />
          <Path d="M30 46 Q60 28 90 46 Z" fill="url(#lanHdBrass)" />
          <Rect x="27" y="45" width="66" height="6" rx="2.5" fill="url(#lanHdBrass)" />
          {/* Glowing glass chamber */}
          <Rect x="34" y="51" width="52" height="58" rx="4" fill="url(#lanHdGlow)" />
          {/* Flame inside */}
          <Path d="M60 64 C66 72, 68 82, 60 88 C52 82, 54 72, 60 64 Z" fill="#FFFDF5" opacity={0.95} />
          <Path d="M60 72 C63 77, 63 83, 60 86 C57 83, 57 77, 60 72 Z" fill="#FFAB00" />
          {/* Ornate filigree bars over glass */}
          <Rect x="32" y="51" width="5" height="58" rx="2" fill="url(#lanHdBrass)" />
          <Rect x="83" y="51" width="5" height="58" rx="2" fill="url(#lanHdBrass)" />
          <Line x1="60" y1="51" x2="60" y2="109" stroke="#7E5322" strokeWidth="2.2" />
          <Path d="M40 53 Q60 64 80 53" fill="none" stroke="#8C5E28" strokeWidth="2" />
          <Path d="M40 107 Q60 94 80 107" fill="none" stroke="#8C5E28" strokeWidth="2" />
          {/* Botanical leaf accent silhouette */}
          <Path d="M60 98 C50 91 49 80 60 75 C71 80 70 91 60 98 Z" fill="none" stroke="#8C5E28" strokeWidth="1.6" />
          {/* Heavy stepped brass base */}
          <Rect x="28" y="109" width="64" height="7" rx="2.5" fill="url(#lanHdBrass)" />
          <Polygon points="24,116 96,116 92,126 28,126" fill="url(#lanHdBrass)" />
          <Rect x="26" y="125" width="10" height="5" rx="2" fill="#6E491F" />
          <Rect x="84" y="125" width="10" height="5" rx="2" fill="#6E491F" />
        </Svg>
      );

    case 'mug_hd':
      return (
        <Svg width={size} height={size * 1.02} viewBox="0 0 120 122">
          <Defs>
            <LinearGradient id="mugHdCeramic" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#EADFD3" />
              <Stop offset="30%" stopColor="#FFFDF9" />
              <Stop offset="75%" stopColor="#F5EAE0" />
              <Stop offset="100%" stopColor="#D7C6B5" />
            </LinearGradient>
            <LinearGradient id="mugHdWood" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#6D4427" />
              <Stop offset="45%" stopColor="#9C663F" />
              <Stop offset="100%" stopColor="#58341B" />
            </LinearGradient>
            <RadialGradient id="mugHdLatte" cx="50%" cy="45%" r="55%">
              <Stop offset="0%" stopColor="#FFFDF9" />
              <Stop offset="55%" stopColor="#E4BA8B" />
              <Stop offset="100%" stopColor="#9C6335" />
            </RadialGradient>
          </Defs>
          {/* Wooden coaster */}
          <Ellipse cx="56" cy="108" rx="41" ry="8" fill="#4A2B16" />
          <Rect x="16" y="99" width="80" height="10" rx="5" fill="url(#mugHdWood)" />
          <Ellipse cx="56" cy="99" rx="40" ry="6.5" fill="#B27A4E" />
          {/* Mug handle */}
          <Path
            d="M84 48 C108 46, 108 86, 82 84"
            fill="none"
            stroke="#DFD0C0"
            strokeWidth="10"
            strokeLinecap="round"
          />
          <Path
            d="M84 48 C105 46, 105 84, 82 82"
            fill="none"
            stroke="#FAF4EC"
            strokeWidth="5"
            strokeLinecap="round"
          />
          {/* Ceramic mug body */}
          <Path
            d="M24 36 L88 36 L84 94 C83 101, 29 101, 28 94 Z"
            fill="url(#mugHdCeramic)"
            stroke="#DECFC0"
            strokeWidth="1"
          />
          {/* Rim & latte foam */}
          <Ellipse cx="56" cy="36" rx="32" ry="9" fill="#FFFDF9" stroke="#E0D2C3" strokeWidth="1.2" />
          <Ellipse cx="56" cy="36.5" rx="28" ry="6.8" fill="url(#mugHdLatte)" />
          {/* Latte art heart */}
          <Path d="M56 39 C51 35, 51 32, 56 34 C61 32, 61 35, 56 39 Z" fill="#FFFDF8" opacity={0.9} />
          {/* Maple leaf pattern on ceramic */}
          <Path
            d="M56 54 L59 61 L66 59 L62 65 L68 69 L60 71 L61 77 L56 73 L51 77 L52 71 L44 69 L50 65 L46 59 L53 61 Z"
            fill="#D4572A"
          />
          <Path
            d="M36 66 L38 71 L43 70 L40 74 L44 77 L38 78 L36 82 L34 78 L29 77 L33 74 L30 70 L34 71 Z"
            fill="#E07A38"
            opacity={0.9}
          />
          <Path
            d="M75 68 L77 72 L81 71 L79 75 L82 77 L77 78 L75 82 L73 78 L69 77 L72 75 L70 71 L73 72 Z"
            fill="#B84220"
            opacity={0.85}
          />
          {/* Soft steam wisps */}
          <Path d="M44 24 Q40 16 46 9" fill="none" stroke="#FFFDF9" strokeWidth="2.2" strokeLinecap="round" opacity={0.6} />
          <Path d="M62 22 Q67 14 61 6" fill="none" stroke="#FFFDF9" strokeWidth="2.2" strokeLinecap="round" opacity={0.55} />
        </Svg>
      );

    case 'hourglass_hd':
      return (
        <Svg width={size} height={size * 1.14} viewBox="0 0 120 136">
          <Defs>
            <LinearGradient id="hgHdBrass" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#6D481C" />
              <Stop offset="26%" stopColor="#D6A451" />
              <Stop offset="50%" stopColor="#FFE4A3" />
              <Stop offset="76%" stopColor="#B88134" />
              <Stop offset="100%" stopColor="#5C3B14" />
            </LinearGradient>
            <LinearGradient id="hgHdSand" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#FFE57F" />
              <Stop offset="55%" stopColor="#FFB300" />
              <Stop offset="100%" stopColor="#C67C00" />
            </LinearGradient>
            <LinearGradient id="hgHdGlass" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.6" />
              <Stop offset="45%" stopColor="#E1F5FE" stopOpacity="0.22" />
              <Stop offset="100%" stopColor="#B3E5FC" stopOpacity="0.45" />
            </LinearGradient>
          </Defs>
          {/* Top & bottom brass plates */}
          <Rect x="22" y="10" width="76" height="9" rx="3" fill="url(#hgHdBrass)" />
          <Rect x="26" y="19" width="68" height="4" rx="2" fill="#8B5E27" />
          <Rect x="26" y="113" width="68" height="4" rx="2" fill="#8B5E27" />
          <Rect x="22" y="117" width="76" height="9" rx="3" fill="url(#hgHdBrass)" />
          {/* 4 turned brass pillars */}
          <Rect x="29" y="23" width="6" height="90" rx="2" fill="url(#hgHdBrass)" />
          <Rect x="85" y="23" width="6" height="90" rx="2" fill="url(#hgHdBrass)" />
          <Circle cx="32" cy="68" r="4.2" fill="url(#hgHdBrass)" />
          <Circle cx="88" cy="68" r="4.2" fill="url(#hgHdBrass)" />
          {/* Glass bulbs */}
          <Path
            d="M39 23 L81 23 C81 48, 65 60, 62 68 C65 76, 81 88, 81 113 L39 113 C39 88, 55 76, 58 68 C55 60, 39 48, 39 23 Z"
            fill="url(#hgHdGlass)"
            stroke="rgba(255,255,255,0.65)"
            strokeWidth="1.5"
          />
          {/* Upper sand */}
          <Path d="M44 43 Q60 47 76 43 C73 53, 64 60, 60 65 C56 60, 47 53, 44 43 Z" fill="url(#hgHdSand)" />
          {/* Falling sand stream */}
          <Line x1="60" y1="65" x2="60" y2="96" stroke="#FFD54F" strokeWidth="2.2" strokeLinecap="round" />
          {/* Lower golden sand mound */}
          <Path d="M41 112 C44 96, 54 91, 60 91 C66 91, 76 96, 79 112 Z" fill="url(#hgHdSand)" />
          {/* Specular glass reflection */}
          <Path d="M44 28 C44 42, 50 51, 54 58" fill="none" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" opacity={0.8} />
          <Path d="M45 106 C46 93, 51 84, 55 78" fill="none" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" opacity={0.65} />
        </Svg>
      );

    case 'snow_globe_hd':
      return (
        <Svg width={size} height={size * 1.1} viewBox="0 0 120 132">
          <Defs>
            <LinearGradient id="sgHdSky" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#3B536D" />
              <Stop offset="55%" stopColor="#6D869E" />
              <Stop offset="100%" stopColor="#C8D6E2" />
            </LinearGradient>
            <LinearGradient id="sgHdBase" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#6B471C" />
              <Stop offset="28%" stopColor="#DBA955" />
              <Stop offset="50%" stopColor="#FFE6A8" />
              <Stop offset="78%" stopColor="#B88235" />
              <Stop offset="100%" stopColor="#583713" />
            </LinearGradient>
            <RadialGradient id="sgHdGlass" cx="34%" cy="28%" r="68%">
              <Stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.45" />
              <Stop offset="60%" stopColor="#E3F2FD" stopOpacity="0.06" />
              <Stop offset="100%" stopColor="#1B2A3A" stopOpacity="0.24" />
            </RadialGradient>
          </Defs>
          {/* Glass sphere background */}
          <Circle cx="60" cy="54" r="44" fill="url(#sgHdSky)" />
          {/* Snow ground inside sphere */}
          <Path d="M21 72 Q60 63 99 72 A44 44 0 0 1 21 72 Z" fill="#F4F8FC" />
          <Path d="M26 78 Q60 72 94 78 A44 44 0 0 1 26 78 Z" fill="#DDE8F2" />
          {/* Evergreen trees */}
          <Polygon points="34,70 41,49 48,70" fill="#2E5E4E" />
          <Polygon points="36,59 41,43 46,59" fill="#3A7562" />
          <Polygon points="80,71 86,52 92,71" fill="#285244" />
          {/* Cozy wooden cabin */}
          <Rect x="51" y="54" width="22" height="17" rx="1.5" fill="#7D4927" />
          <Polygon points="48,55 62,42 76,55" fill="#F8FBFF" />
          <Polygon points="50,55 62,45 74,55" fill="#5D3217" />
          {/* Glowing cabin window */}
          <Rect x="55" y="59" width="6" height="6" rx="1" fill="#FFD54F" />
          <Rect x="64" y="61" width="5" height="9" rx="1" fill="#4A2712" />
          {/* Falling snow dots */}
          <Circle cx="44" cy="30" r="1.6" fill="#FFFFFF" opacity={0.9} />
          <Circle cx="72" cy="26" r="1.8" fill="#FFFFFF" opacity={0.85} />
          <Circle cx="58" cy="22" r="1.4" fill="#FFFFFF" opacity={0.9} />
          <Circle cx="82" cy="40" r="1.5" fill="#FFFFFF" opacity={0.85} />
          <Circle cx="35" cy="42" r="1.4" fill="#FFFFFF" opacity={0.8} />
          <Circle cx="66" cy="37" r="1.2" fill="#FFFFFF" opacity={0.85} />
          {/* Glass shading & highlight arc */}
          <Circle cx="60" cy="54" r="44" fill="url(#sgHdGlass)" stroke="rgba(255,255,255,0.6)" strokeWidth="1.4" />
          <Path d="M28 40 A36 36 0 0 1 56 17" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeLinecap="round" opacity={0.75} />
          {/* Ornate brass base */}
          <Rect x="29" y="92" width="62" height="8" rx="4" fill="url(#sgHdBase)" />
          <Path d="M26 100 L94 100 L98 114 C98 119, 22 119, 22 114 Z" fill="url(#sgHdBase)" />
          <Rect x="19" y="114" width="82" height="8" rx="4" fill="url(#sgHdBase)" />
          {/* Filigree crest dot */}
          <Circle cx="60" cy="107" r="3" fill="#FFF3C4" opacity={0.85} />
        </Svg>
      );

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

    case 'monstera_hd':
      return (
        <Svg width={size} height={size * 1.14} viewBox="0 0 120 136">
          <Defs>
            <LinearGradient id="monHdPot" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#DDD0BE" />
              <Stop offset="32%" stopColor="#FAF4EA" />
              <Stop offset="76%" stopColor="#E9DEC9" />
              <Stop offset="100%" stopColor="#B8A68E" />
            </LinearGradient>
            <LinearGradient id="monHdBrass" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#8C5D2B" />
              <Stop offset="35%" stopColor="#D8A756" />
              <Stop offset="58%" stopColor="#F5D78E" />
              <Stop offset="100%" stopColor="#72481D" />
            </LinearGradient>
            <LinearGradient id="monHdLeafBack" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#3B8C4A" />
              <Stop offset="100%" stopColor="#1A4B27" />
            </LinearGradient>
            <LinearGradient id="monHdLeafFront" x1="0.2" y1="0" x2="0.8" y2="1">
              <Stop offset="0%" stopColor="#7AD170" />
              <Stop offset="45%" stopColor="#3E9A4B" />
              <Stop offset="100%" stopColor="#1E5D2E" />
            </LinearGradient>
            <LinearGradient id="monHdLeafSide" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0%" stopColor="#65BE60" />
              <Stop offset="100%" stopColor="#266C36" />
            </LinearGradient>
          </Defs>
          {/* Back-left split leaf */}
          <Path d="M54 84 Q42 64 31 50" fill="none" stroke="#255A31" strokeWidth="3.6" strokeLinecap="round" />
          <Path
            d="M15 24 C23 20, 34 22, 41 28 L33 34 L44 34 C49 41, 49 50, 44 57 C36 62, 26 60, 20 53 L29 48 L18 46 C12 39, 11 30, 15 24 Z"
            fill="url(#monHdLeafBack)"
          />
          <Path d="M19 28 Q30 40 39 54" fill="none" stroke="#66BB6A" strokeWidth="1.2" opacity={0.45} strokeLinecap="round" />

          {/* Back-right split leaf */}
          <Path d="M64 84 Q76 62 87 48" fill="none" stroke="#1E4C28" strokeWidth="3.6" strokeLinecap="round" />
          <Path
            d="M104 20 C95 16, 84 18, 77 25 L85 31 L74 31 C69 39, 70 48, 76 55 C84 60, 94 58, 100 50 L91 45 L102 43 C108 36, 108 26, 104 20 Z"
            fill="url(#monHdLeafBack)"
          />
          <Path d="M100 24 Q89 37 80 51" fill="none" stroke="#66BB6A" strokeWidth="1.2" opacity={0.4} strokeLinecap="round" />

          {/* Young side leaf (right lower) */}
          <Path d="M66 84 Q80 74 91 68" fill="none" stroke="#2D6D3B" strokeWidth="3" strokeLinecap="round" />
          <Path
            d="M106 54 C96 52, 85 56, 81 66 C82 75, 92 80, 102 74 C107 69, 109 60, 106 54 Z"
            fill="url(#monHdLeafSide)"
          />
          <Path d="M102 58 Q93 64 85 69" fill="none" stroke="#A5D6A7" strokeWidth="1.1" opacity={0.55} strokeLinecap="round" />

          {/* Main stems rising from soil */}
          <Path d="M58 86 Q57 68 58 58" fill="none" stroke="#367A43" strokeWidth="4" strokeLinecap="round" />

          {/* Hero center fenestrated Monstera leaf */}
          <Path
            d="M58 10 C67 15, 74 21, 77 28 L64 33 L79 37 C81 42, 81 46, 80 50 L65 52 L78 58 C76 67, 68 72, 58 67 C48 72, 40 67, 38 58 L51 52 L36 50 C35 46, 35 42, 37 37 L52 33 L39 28 C42 21, 49 15, 58 10 Z"
            fill="url(#monHdLeafFront)"
          />
          {/* Midrib & veins on hero leaf */}
          <Path d="M58 14 L58 65" fill="none" stroke="#B9E8B5" strokeWidth="1.8" opacity={0.75} strokeLinecap="round" />
          <Path d="M58 26 L70 24 M58 41 L74 41 M58 56 L70 59" fill="none" stroke="#A5D6A7" strokeWidth="1.1" opacity={0.6} strokeLinecap="round" />
          <Path d="M58 26 L46 24 M58 41 L42 41 M58 56 L46 59" fill="none" stroke="#A5D6A7" strokeWidth="1.1" opacity={0.6} strokeLinecap="round" />

          {/* Ceramic planter & soil */}
          <Ellipse cx="60" cy="84" rx="28" ry="6.5" fill="#3B2518" />
          <Path
            d="M30 84 L90 84 L84 121 C83 125, 37 125, 36 121 Z"
            fill="url(#monHdPot)"
            stroke="#C9B9A2"
            strokeWidth="0.9"
          />
          {/* Fluted ceramic vertical ribs */}
          <Line x1="42" y1="90" x2="44" y2="120" stroke="#C8B69E" strokeWidth="1.3" opacity={0.45} />
          <Line x1="51" y1="90" x2="52" y2="121" stroke="#C8B69E" strokeWidth="1.3" opacity={0.35} />
          <Line x1="60" y1="90" x2="60" y2="121" stroke="#C8B69E" strokeWidth="1.3" opacity={0.35} />
          <Line x1="69" y1="90" x2="68" y2="121" stroke="#C8B69E" strokeWidth="1.3" opacity={0.4} />
          <Line x1="78" y1="90" x2="76" y2="120" stroke="#C8B69E" strokeWidth="1.3" opacity={0.5} />
          {/* Rim & brass accent band */}
          <Rect x="28" y="81" width="64" height="7" rx="3.5" fill="url(#monHdPot)" stroke="#D4C4AE" strokeWidth="0.8" />
          <Rect x="35" y="117" width="50" height="4" rx="2" fill="url(#monHdBrass)" />
          {/* Ceramic saucer */}
          <Path d="M31 124 L89 124 L85 130 C84 131, 36 131, 35 130 Z" fill="url(#monHdBrass)" />
        </Svg>
      );

    case 'bonsai_hd':
      return (
        <Svg width={size} height={size * 1.08} viewBox="0 0 120 130">
          <Defs>
            <LinearGradient id="bonHdPot" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#1E464E" />
              <Stop offset="32%" stopColor="#46838E" />
              <Stop offset="68%" stopColor="#31656F" />
              <Stop offset="100%" stopColor="#16353B" />
            </LinearGradient>
            <LinearGradient id="bonHdBark" x1="0" y1="0" x2="1" y2="0">
              <Stop offset="0%" stopColor="#4A2B18" />
              <Stop offset="45%" stopColor="#8B5838" />
              <Stop offset="100%" stopColor="#3E2212" />
            </LinearGradient>
            <LinearGradient id="bonHdMoss" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#77C062" />
              <Stop offset="100%" stopColor="#3A7532" />
            </LinearGradient>
            <LinearGradient id="bonHdLeafTop" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#7FD36E" />
              <Stop offset="55%" stopColor="#3B8E42" />
              <Stop offset="100%" stopColor="#1D5427" />
            </LinearGradient>
            <LinearGradient id="bonHdLeafSide" x1="0" y1="0" x2="0" y2="1">
              <Stop offset="0%" stopColor="#6DC45E" />
              <Stop offset="60%" stopColor="#327D39" />
              <Stop offset="100%" stopColor="#194822" />
            </LinearGradient>
          </Defs>
          {/* Gnarled bonsai trunk & branches */}
          <Path
            d="M48 97 C47 84, 34 78, 39 65 C43 54, 62 52, 60 36 L67 36 C70 54, 52 60, 49 69 C46 78, 60 85, 62 97 Z"
            fill="url(#bonHdBark)"
          />
          {/* Left branch */}
          <Path d="M43 68 Q31 62 28 54" fill="none" stroke="#6E442A" strokeWidth="5.5" strokeLinecap="round" />
          {/* Right branch */}
          <Path d="M58 55 Q76 54 86 48" fill="none" stroke="#6E442A" strokeWidth="5.5" strokeLinecap="round" />
          {/* Exposed surface roots */}
          <Path d="M48 95 Q39 98 34 97" fill="none" stroke="#5A351E" strokeWidth="3.5" strokeLinecap="round" />
          <Path d="M60 95 Q68 98 73 97" fill="none" stroke="#5A351E" strokeWidth="3.5" strokeLinecap="round" />
          {/* Warm bark highlight */}
          <Path d="M53 92 C50 82, 42 75, 45 66 C48 58, 63 54, 63 41" fill="none" stroke="#AD7854" strokeWidth="1.6" opacity={0.55} strokeLinecap="round" />

          {/* Left foliage pad */}
          <Path
            d="M11 54 C11 45, 20 41, 27 43 C32 38, 42 41, 45 48 C48 53, 45 58, 38 58 L18 58 C13 58, 11 56, 11 54 Z"
            fill="url(#bonHdLeafSide)"
          />
          <Ellipse cx="26" cy="46" rx="11" ry="4.5" fill="#82D874" opacity={0.38} />

          {/* Right foliage pad */}
          <Path
            d="M68 48 C68 40, 76 36, 84 38 C90 34, 101 37, 105 44 C108 50, 104 54, 97 54 L75 54 C70 54, 68 51, 68 48 Z"
            fill="url(#bonHdLeafSide)"
          />
          <Ellipse cx="88" cy="42" rx="12" ry="4.5" fill="#82D874" opacity={0.38} />

          {/* Crown apex foliage pad */}
          <Path
            d="M32 34 C31 23, 41 18, 50 19 C56 11, 71 12, 76 20 C85 20, 92 26, 89 35 C87 39, 81 40, 75 40 L43 40 C36 40, 32 38, 32 34 Z"
            fill="url(#bonHdLeafTop)"
          />
          <Ellipse cx="58" cy="21" rx="16" ry="5.5" fill="#9AE38B" opacity={0.42} />
          <Ellipse cx="73" cy="27" rx="9" ry="4" fill="#8CE07C" opacity={0.32} />

          {/* Moss mound & accent river stone */}
          <Path d="M24 98 Q46 90 68 95 Q84 93 96 98 Z" fill="url(#bonHdMoss)" />
          <Ellipse cx="84" cy="96" rx="7" ry="4.5" fill="#8E877C" />
          <Ellipse cx="82.5" cy="94.8" rx="3.5" ry="1.8" fill="#B5AFA4" opacity={0.65} />

          {/* Shallow glazed ceramic bonsai tray */}
          <Rect x="17" y="96" width="86" height="5.5" rx="2.5" fill="url(#bonHdPot)" stroke="#5EA1AD" strokeWidth="0.6" />
          <Path d="M21 101 L99 101 L94 119 C93 120, 27 120, 26 119 Z" fill="url(#bonHdPot)" />
          {/* Rim highlight & tray feet */}
          <Line x1="22" y1="98" x2="98" y2="98" stroke="#85C7D2" strokeWidth="1" opacity={0.45} strokeLinecap="round" />
          <Rect x="27" y="119" width="11" height="5" rx="2" fill="#18383F" />
          <Rect x="82" y="119" width="11" height="5" rx="2" fill="#18383F" />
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
        {styleMeta.textureKind === 'walnut_cabinet' ? (
          <G>
            <Defs>
              <RadialGradient id="thumbWalnutGlow" cx="50%" cy="15%" r="65%">
                <Stop offset="0%" stopColor="#FFD270" stopOpacity="0.65" />
                <Stop offset="65%" stopColor="#6A3B1E" stopOpacity="0.2" />
                <Stop offset="100%" stopColor="#1B0E07" stopOpacity="0.55" />
              </RadialGradient>
            </Defs>
            <Rect x="0" y="0" width="120" height="74" fill="#2A170D" />
            <Rect x="0" y="0" width="120" height="74" fill="url(#thumbWalnutGlow)" />
            {/* Side pillars */}
            <Rect x="0" y="0" width="8" height="74" fill="#4E2E1B" />
            <Rect x="112" y="0" width="8" height="74" fill="#4E2E1B" />
            {/* Mini spotlight pucks */}
            <Ellipse cx="32" cy="4" rx="7" ry="2" fill="#FFE599" />
            <Ellipse cx="60" cy="4" rx="7" ry="2" fill="#FFE599" />
            <Ellipse cx="88" cy="4" rx="7" ry="2" fill="#FFE599" />
            {/* Books with gold foil */}
            <Rect x="22" y="21" width="11" height="33" rx="1.5" fill="#1F5143" />
            <Rect x="35" y="17" width="12" height="37" rx="1.5" fill="#7A2424" />
            <Rect x="49" y="19" width="12" height="35" rx="1.5" fill="#233754" />
            <Rect x="63" y="22" width="11" height="32" rx="1.5" fill="#EDE2CF" />
            <Rect x="76" y="18" width="12" height="36" rx="1.5" fill="#7B4322" />
            {/* Walnut plank */}
            <Rect x="6" y="54" width="108" height="4" fill="#75492E" />
            <Rect x="6" y="58" width="108" height="7" fill="#492B19" />
            <Rect x="6" y="65" width="108" height="6" fill="rgba(0,0,0,0.45)" />
          </G>
        ) : (
          <>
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
          </>
        )}
      </Svg>
    </View>
  );
}

export function EdgeDecorationThumbnail({
  decoration,
}: {
  decoration: ShelfEdgeDecorationId;
}) {
  const isHd = decoration === 'spotlights_hd';
  return (
    <View style={{ width: '100%', height: 74, borderRadius: 12, overflow: 'hidden' }}>
      <Svg width="100%" height="100%" viewBox="0 0 120 74" preserveAspectRatio="none">
        <Rect x="0" y="0" width="120" height="74" fill={isHd ? '#29170D' : '#16688B'} />
        {isHd ? (
          <G>
            <Defs>
              <LinearGradient id="thumbSpotCone" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0%" stopColor="#FFE69E" stopOpacity="0.68" />
                <Stop offset="100%" stopColor="#E68A2E" stopOpacity="0" />
              </LinearGradient>
            </Defs>
            {[26, 60, 94].map((x) => (
              <G key={x}>
                <Polygon points={`${x - 5},6 ${x + 5},6 ${x + 24},55 ${x - 24},55`} fill="url(#thumbSpotCone)" />
                <Ellipse cx={x} cy="6" rx="6" ry="2" fill="#FFF8DC" />
              </G>
            ))}
            <Rect x="0" y="0" width="120" height="6" fill="#462817" />
          </G>
        ) : (
          <G opacity={0.4}>
            <Line x1="0" y1="18" x2="120" y2="18" stroke="#0E4B66" strokeWidth="1" />
            <Line x1="0" y1="38" x2="120" y2="38" stroke="#0E4B66" strokeWidth="1" />
          </G>
        )}
        <Rect x="0" y="52" width="120" height="5" fill={isHd ? '#6A4129' : '#F8A9C4'} />
        <Rect x="0" y="57" width="120" height="6" fill={isHd ? '#462917' : '#EC739E'} />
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
