import { fetchWithTimeout } from './bookSearchService';

export interface DictionaryLookupResult {
  word: string;
  phonetic?: string;
  partOfSpeech?: string;
  definition: string;
  example?: string;
}

export async function lookupWordDefinition(
  rawWord: string,
  signal?: AbortSignal
): Promise<DictionaryLookupResult | null> {
  const word = rawWord.trim().toLowerCase();
  if (!word) return null;

  try {
    const res = await fetchWithTimeout(
      `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
      { signal }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!Array.isArray(data) || data.length === 0) return null;

    const entry = data[0];
    const meaning = Array.isArray(entry.meanings) ? entry.meanings[0] : undefined;
    const def = meaning && Array.isArray(meaning.definitions) ? meaning.definitions[0] : undefined;

    if (!def?.definition) return null;

    return {
      word: entry.word || word,
      phonetic: entry.phonetic || entry.phonetics?.find((p: any) => p?.text)?.text,
      partOfSpeech: meaning?.partOfSpeech,
      definition: def.definition,
      example: def.example,
    };
  } catch {
    return null;
  }
}

const WORD_OF_THE_DAY_BANK: DictionaryLookupResult[] = [
  {
    word: 'bibliophile',
    phonetic: '/ˈbɪb.li.ə.faɪl/',
    partOfSpeech: 'noun',
    definition: 'A person who collects or has a great love of books.',
  },
  {
    word: 'tsundoku',
    phonetic: '/tsɯn.do.kɯ/',
    partOfSpeech: 'noun',
    definition: 'The habit of acquiring reading materials and letting them pile up unread.',
  },
  {
    word: 'petrichor',
    phonetic: '/ˈpɛt.rɪ.kɔːr/',
    partOfSpeech: 'noun',
    definition: 'A pleasant smell that frequently accompanies the first rain after a long period of warm, dry weather.',
  },
  {
    word: 'ephemeral',
    phonetic: '/ɪˈfɛm.ər.əl/',
    partOfSpeech: 'adjective',
    definition: 'Lasting for a very short time.',
  },
  {
    word: 'lucid',
    phonetic: '/ˈluː.sɪd/',
    partOfSpeech: 'adjective',
    definition: 'Expressed clearly; easy to understand.',
  },
  {
    word: 'sonder',
    phonetic: '/ˈsɒn.dər/',
    partOfSpeech: 'noun',
    definition: 'The realization that each random passerby is living a life as vivid and complex as your own.',
  },
  {
    word: 'mellifluous',
    phonetic: '/məˈlɪf.lu.əs/',
    partOfSpeech: 'adjective',
    definition: 'Sweet or musical; pleasant to hear.',
  },
  {
    word: 'ineffable',
    phonetic: '/ɪnˈɛf.ə.bəl/',
    partOfSpeech: 'adjective',
    definition: 'Too great or extreme to be expressed or described in words.',
  },
];

export function getWordOfTheDay(date = new Date()): DictionaryLookupResult {
  const dayOfYear = Math.floor(
    (date.getTime() - new Date(date.getFullYear(), 0, 0).getTime()) / 86400000
  );
  return WORD_OF_THE_DAY_BANK[dayOfYear % WORD_OF_THE_DAY_BANK.length];
}
