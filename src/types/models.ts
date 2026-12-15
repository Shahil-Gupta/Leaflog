export type SyncStatus = 'PENDING_UPLOAD' | 'SYNCED' | 'PENDING_DELETE';

export type BookFormat = 'PHYSICAL' | 'EBOOK' | 'AUDIOBOOK';
export type BookStatus = 'READING' | 'TO_READ' | 'FINISHED' | 'DNF';
export type LibraryViewMode = 'BOOKSHELF' | 'CAROUSEL' | 'GRID';
export type ShelfOrientation = 'VERTICAL' | 'HORIZONTAL' | 'COVER';
export type SpineStyleId = 'auto' | 'modern' | 'botanical' | 'celestial' | 'plaque' | 'vintage';
export type ShelfStyleId = 'bookly' | 'wood' | 'cosy' | 'white' | 'midnight' | 'walnut_hd';
export type ShelfEdgeDecorationId =
  | 'none'
  | 'warm_lights'
  | 'autumn_leaves'
  | 'pumpkins'
  | 'vines'
  | 'spotlights_hd';
export type MascotCostumeId =
  | 'none'
  | 'wizard_hat'
  | 'witch_hat'
  | 'santa_hat'
  | 'reading_glasses'
  | 'flower_crown'
  | 'crown';
export type GoalPeriod = 'DAILY' | 'MONTHLY' | 'YEARLY';
export type GoalMetric = 'TIME_MINUTES' | 'PAGES' | 'BOOKS';
export type CharacterRole = 'PROTAGONIST' | 'ANTAGONIST' | 'SUPPORTING' | 'OTHER';
export type RatingCriterion = 'PLOT' | 'CHARACTERS' | 'WRITING' | 'PACING' | 'ENJOYMENT';

export const DEFAULT_COLLECTION_IDS = {
  READING: 'default_reading',
  TO_READ: 'default_to_read',
  FINISHED: 'default_finished',
  DNF: 'default_dnf',
} as const;

export interface SyncableEntity {
  localId: string;
  syncDate: number;
  isDeleted: boolean;
  syncStatus: SyncStatus;
}

export interface Book extends SyncableEntity {
  title: string;
  author: string;
  isbn?: string;
  description?: string;
  publisher?: string;
  publishedDate?: string;
  language?: string;
  genres: string[];

  format: BookFormat;
  status: BookStatus;
  collectionIds: string[];
  orderInList: number;

  // Artwork
  coverUrl?: string;
  cloudCoverUrl?: string;
  localCoverPath?: string;
  localSpinePath?: string;
  spineColorHex?: string;
  spineStyle?: SpineStyleId;
  spineFoilHex?: string;

  // Progress Tracking
  totalPages: number;
  basePages: number;
  currentPage: number;
  isPercentageMode: boolean;
  totalAudioMs: number;
  currentAudioMs: number;
  readTimes: number;

  // Dates & Per-Book Goal
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  lastSessionAt?: number;
  targetEndDate?: number;

  // Rating & Borrow/Lend Tracking
  rating?: number;
  review?: string;
  borrowedFrom?: string;
  lentTo?: string;
}

export interface BookReadRecord extends SyncableEntity {
  bookId: string;
  startedAt?: number;
  finishedAt?: number;
  createdAt: number;
}

export interface ReadingSession extends SyncableEntity {
  bookId: string;
  startDate: number;
  endDate: number;
  readTimeMs: number;
  startPage: number;
  endPage: number;
  pagesRead: number;
  isAudioBook: boolean;
}

export interface Goal extends SyncableEntity {
  period: GoalPeriod;
  metric: GoalMetric;
  targetValue: number;
  progressValue: number;
  startDate: number;
  endDate: number;
  isActive: boolean;
  isCompleted: boolean;
}

export interface BookCollection extends SyncableEntity {
  name: string;
  orderInList: number;
  isDefault: boolean;
}

export interface Quote extends SyncableEntity {
  bookId: string;
  text: string;
  pageNumber?: string;
  title?: string;
  localPhotoPath?: string;
  dateAdded: number;
}

export interface Thought extends SyncableEntity {
  bookId: string;
  text: string;
  pageNumber?: string;
  title?: string;
  dateAdded: number;
}

export interface WordDefinition extends SyncableEntity {
  bookId: string;
  word: string;
  definition: string;
  phonetic?: string;
  partOfSpeech?: string;
  dateAdded: number;
}

export interface BookCharacter extends SyncableEntity {
  bookId: string;
  name: string;
  role: CharacterRole;
  gender?: string;
  notes?: string;
  dateAdded: number;
}

export interface BookCriterionRating extends SyncableEntity {
  bookId: string;
  criterion: RatingCriterion;
  score: number;
}

export interface ShelfPlacement extends SyncableEntity {
  rowIndex: number;
  slotIndex: number;
  itemType: 'BOOK' | 'DECORATION';
  bookId?: string;
  decorationKey?: string;
  orientation: ShelfOrientation;
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  xpReward: number;
  diamondReward: number;
  unlockedAt?: number;
}

export interface UserProfile {
  uid: string;
  displayName: string;
  isAnonymous: boolean;
  onboardingCompleted: boolean;
  level: number;
  xp: number;
  diamonds: number;
  currentStreak: number;
  bestStreak: number;
  streakFreezes: number;
  lastReadDateYMD?: string;
  activeThemeId: string;
  darkMode: 'SYSTEM' | 'LIGHT' | 'DARK';
  libraryView: LibraryViewMode;
  shelfStyle: ShelfStyleId;
  shelfEdgeDecor: ShelfEdgeDecorationId;
  mascotCostume: MascotCostumeId;
  dailyReminderTime: string; // 'HH:mm'
  dailyReminderEnabled: boolean;
  showDetailedEndSession: boolean;
  lastSyncedAt?: number;
  updatedAt: number;
}

export interface BookFilterOptions {
  format?: BookFormat | 'ALL';
  status?: BookStatus | 'ALL';
  hasQuotes?: boolean;
  hasNotes?: boolean;
  borrowedOrLent?: boolean;
  sortBy: 'RECENT' | 'TITLE' | 'AUTHOR' | 'PROGRESS' | 'RATING';
}
