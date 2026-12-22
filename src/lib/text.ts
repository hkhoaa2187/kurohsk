const TONE_MAP: Record<string, string> = {
  ā: 'a', á: 'a', ǎ: 'a', à: 'a',
  ē: 'e', é: 'e', ě: 'e', è: 'e',
  ī: 'i', í: 'i', ǐ: 'i', ì: 'i',
  ō: 'o', ó: 'o', ǒ: 'o', ò: 'o',
  ū: 'u', ú: 'u', ǔ: 'u', ù: 'u',
  ǖ: 'v', ǘ: 'v', ǚ: 'v', ǜ: 'v', ü: 'v',
};

export function stripToneMarks(str: string): string {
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
export function extractHanzi(str: string): string {
  return (str.match(/[\u4e00-\u9fff]/g) || []).join('');
}

/** Normalize Pinyin string by stripping tones, punctuation, and spaces */
export function normalizePinyin(str: string): string {
  return stripToneMarks(str).replace(/[^a-z0-9]/g, '');
}

export function checkDictationMatch(
  userInput: string,
  targetSentence: string,
  targetPinyin: string,
  allowPinyin: boolean
): { matchedChars: Set<number>; isExact: boolean; ratio: number } {
  const targetHanzi = extractHanzi(targetSentence);
  const inputHanzi = extractHanzi(userInput);
  const matchedChars = new Set<number>();

  if (targetHanzi.length === 0) {
    return { matchedChars, isExact: true, ratio: 1 };
  }

  // Check Hanzi match (order-aware greedy matching so typing from start lights up chips cleanly)
  let tIdx = 0;
  for (let i = 0; i < inputHanzi.length && tIdx < targetHanzi.length; i++) {
    const ch = inputHanzi[i];
    const found = targetHanzi.indexOf(ch, tIdx);
    if (found !== -1) {
      matchedChars.add(found);
      tIdx = found + 1;
    }
  }

  const hanziExact = inputHanzi === targetHanzi;
  let pinyinExact = false;
  if (allowPinyin && !hanziExact) {
    const normInput = normalizePinyin(userInput);
    const normTarget = normalizePinyin(targetPinyin);
    if (normTarget.length > 0 && normInput === normTarget) {
      pinyinExact = true;
      for (let k = 0; k < targetHanzi.length; k++) matchedChars.add(k);
    }
  }

  return {
    matchedChars,
    isExact: hanziExact || pinyinExact,
    ratio: matchedChars.size / targetHanzi.length,
  };
}
