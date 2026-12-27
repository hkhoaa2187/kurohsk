import { pinyin } from 'pinyin-pro';

const TONE_MAP: Record<string, string> = {
  ā: 'a', á: 'a', ǎ: 'a', à: 'a',
  ē: 'e', é: 'e', ě: 'e', è: 'e',
  ī: 'i', í: 'i', ǐ: 'i', ì: 'i',
  ō: 'o', ó: 'o', ǒ: 'o', ò: 'o',
  ū: 'u', ú: 'u', ǔ: 'u', ù: 'u',
  ǖ: 'v', ǘ: 'v', ǚ: 'v', ǜ: 'v', ü: 'v',
};

export function stripToneMarks(str: string | null | undefined): string {
  if (!str) return '';
  return str
    .toLowerCase()
    .split('')
    .map((ch) => TONE_MAP[ch] || ch)
    .join('')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const CJK_REGEX = /[\u4e00-\u9fff]/;

export interface TokenChunk {
  text: string;
  isWord: boolean; // true = Hanzi chunk, false = punctuation / space
  charCount: number;
}

/**
 * Splits a Chinese sentence into Baolingo-style word/character chips.
 * Groups 1-2 consecutive Hanzi chars into natural chunks (matching the target word if present),
 * keeping punctuation separate like `[ • • ] [ • • ] 。`
 */
export function tokenizeSentence(sentence: string, focusWord?: string): TokenChunk[] {
  const chunks: TokenChunk[] = [];
  let i = 0;
  const cleanFocus = focusWord ? focusWord.replace(/[^\u4e00-\u9fff]/g, '') : '';

  while (i < sentence.length) {
    const ch = sentence[i];
    if (!CJK_REGEX.test(ch)) {
      chunks.push({ text: ch, isWord: false, charCount: 1 });
      i += 1;
      continue;
    }

    // If the focus word starts here, keep it together as a single chip
    if (cleanFocus && cleanFocus.length >= 2 && sentence.startsWith(cleanFocus, i)) {
      chunks.push({ text: cleanFocus, isWord: true, charCount: cleanFocus.length });
      i += cleanFocus.length;
      continue;
    }

    // Otherwise group up to 2 Hanzi characters (unless next char starts the focusWord)
    let end = i + 1;
    if (
      end < sentence.length &&
      CJK_REGEX.test(sentence[end]) &&
      !(cleanFocus && cleanFocus.length >= 2 && sentence.startsWith(cleanFocus, end))
    ) {
      end = i + 2;
    }
    const piece = sentence.slice(i, end);
    chunks.push({ text: piece, isWord: true, charCount: piece.length });
    i = end;
  }

  return chunks;
}

/** Normalize Hanzi string by stripping punctuation and whitespace for dictation comparison */
export function extractHanzi(str: string | null | undefined): string {
  if (!str) return '';
  return (str.match(/[\u4e00-\u9fff]/g) || []).join('');
}

/**
 * Returns full sentence pinyin with tone marks for any Chinese text.
 */
export function getSentencePinyin(sentence: string): string {
  if (!sentence) return '';
  return pinyin(sentence);
}

/**
 * Returns context-aware pinyin (with tone marks) for each Hanzi character in `sentence`.
 * Output array length strictly matches `extractHanzi(sentence).length`.
 */
export function getHanziPinyinList(sentence: string): string[] {
  if (!sentence) return [];
  const all = pinyin(sentence, { type: 'array' });
  const result: string[] = [];
  for (let i = 0; i < sentence.length; i++) {
    if (CJK_REGEX.test(sentence[i])) {
      result.push(all[i] || '');
    }
  }
  return result;
}

/** Normalize Pinyin string by stripping tones, punctuation, and spaces */
export function normalizePinyin(str: string | null | undefined): string {
  return stripToneMarks(str).replace(/[^a-z0-9]/g, '');
}

export function checkDictationMatch(
  userInput: string,
  targetSentence: string,
  targetPinyin: string,
  allowPinyin: boolean,
  alreadyMatched?: Set<number>
): { matchedChars: Set<number>; isExact: boolean; ratio: number } {
  const targetHanzi = extractHanzi(targetSentence);
  const inputHanzi = extractHanzi(userInput);
  const matchedChars = new Set<number>();

  if (targetHanzi.length === 0) {
    return { matchedChars, isExact: false, ratio: 0 };
  }

  // Order-independent greedy longest-contiguous-substring matching:
  // Users can type any part of the sentence (e.g. the second half first, or phrases in any order)
  // and matching characters light up at their true positions while untyped parts stay masked.
  // When two candidate spans have the same length, prefer the one covering more unlocked positions.
  const tLen = targetHanzi.length;
  const iLen = inputHanzi.length;
  const targetUsed = new Array<boolean>(tLen).fill(false);
  const inputUsed = new Array<boolean>(iLen).fill(false);

  while (true) {
    let bestLen = 0;
    let bestNewCount = -1;
    let bestT = -1;
    let bestI = -1;

    for (let i = 0; i < iLen; i++) {
      if (inputUsed[i]) continue;
      for (let t = 0; t < tLen; t++) {
        if (targetUsed[t] || inputHanzi[i] !== targetHanzi[t]) continue;
        let len = 1;
        let newCount = alreadyMatched?.has(t) ? 0 : 1;
        while (
          i + len < iLen &&
          t + len < tLen &&
          !inputUsed[i + len] &&
          !targetUsed[t + len] &&
          inputHanzi[i + len] === targetHanzi[t + len]
        ) {
          if (!alreadyMatched?.has(t + len)) newCount++;
          len++;
        }
        if (len > bestLen || (len === bestLen && newCount > bestNewCount)) {
          bestLen = len;
          bestNewCount = newCount;
          bestT = t;
          bestI = i;
        }
      }
    }

    if (bestLen === 0) break;
    for (let d = 0; d < bestLen; d++) {
      targetUsed[bestT + d] = true;
      inputUsed[bestI + d] = true;
      matchedChars.add(bestT + d);
    }
  }

  const effectiveSize = alreadyMatched
    ? new Set([...alreadyMatched, ...matchedChars]).size
    : matchedChars.size;
  const hanziComplete = effectiveSize === tLen;
  let pinyinExact = false;
  if (allowPinyin && !hanziComplete) {
    const normInput = normalizePinyin(userInput);
    const normTarget = normalizePinyin(targetPinyin);
    if (normTarget.length > 0 && normInput === normTarget) {
      pinyinExact = true;
      for (let k = 0; k < tLen; k++) matchedChars.add(k);
    }
  }

  return {
    matchedChars,
    isExact: hanziComplete || pinyinExact,
    ratio: (pinyinExact ? tLen : effectiveSize) / tLen,
  };
}
