import { prisma } from "../lib/prisma.js";
export interface TextChunk {
  chunkIndex: number;
  content: string;
}

export function splitTextIntoChunks(
  text: string,
  chunkSize: number = 1000,
  overlap: number = 150
): TextChunk[] {
  if (!text.trim()) {
    return [];
  }

  if (
    !Number.isInteger(chunkSize) ||
    !Number.isInteger(overlap) ||
    chunkSize <= 0 ||
    overlap < 0 ||
    overlap >= chunkSize
  ) {
    throw new Error("Invalid chunk size or overlap");
  }

  const chunks: TextChunk[] = [];
  const cleanedText = text.trim();

  let start = 0;
  let chunkIndex = 0;

  while (start < cleanedText.length) {
    let end = Math.min(start + chunkSize, cleanedText.length);

    if (end < cleanedText.length) {
      const paragraphBreak = cleanedText.lastIndexOf("\n", end);

const sentenceBreaks = [
  cleanedText.lastIndexOf(". ", end),
  cleanedText.lastIndexOf("? ", end),
  cleanedText.lastIndexOf("! ", end),
];

const sentenceBreak = Math.max(...sentenceBreaks);

const boundary = Math.max(
  paragraphBreak,
  sentenceBreak
);

      if (
  boundary > start + chunkSize * 0.5 &&
  boundary < end
) {
  end = boundary + 1;
}
    }

    const content = cleanedText.slice(start, end).trim();

    if (content) {
      chunks.push({
        chunkIndex,
        content,
      });

      chunkIndex++;
    }

    if (end >= cleanedText.length) {
      break;
    }

   start = end - overlap;

// Move to the next sentence boundary when possible
const nextSentenceBreaks = [
  cleanedText.indexOf(". ", start),
  cleanedText.indexOf("? ", start),
  cleanedText.indexOf("! ", start),
  cleanedText.indexOf("\n", start),
].filter(
  (position) =>
    position !== -1 &&
    position < end &&
    position >= end - overlap
);

if (nextSentenceBreaks.length > 0) {
  start = Math.min(...nextSentenceBreaks) + 2;
} else {
  // Fallback: move to the next word boundary
  while (
    start < end &&
    start < cleanedText.length &&
    !/\s/.test(cleanedText[start] ?? "")
  ) {
    start++;
  }
}
  }

  return chunks;
}


export async function saveDocumentChunks(
  documentId: string,
  text: string
) {
  const chunks = splitTextIntoChunks(text);

  if (chunks.length === 0) {
    throw new Error("No content available to create chunks");
  }

  return prisma.$transaction(async (tx) => {
    await tx.knowledgeChunk.deleteMany({
      where: { documentId },
    });

    await tx.knowledgeChunk.createMany({
      data: chunks.map((chunk) => ({
        documentId,
        chunkIndex: chunk.chunkIndex,
        content: chunk.content,
      })),
    });

    return chunks.length;
  });
}