import { normalizeNotation } from '@/utils/chords'

export interface ParsedSongFile {
  title: string
  content: string
  capo: number
}

// Linia naglowka pliku, np. "Capo: 3", "Kapodaster 4", "capo=2"
const CAPO_RE = /^\s*(?:capo|kapo(?:daster)?)\s*[:=]?\s*(\d{1,2})\s*$/i

/**
 * Zamienia plik tekstowy z piosenka na dane do zapisania.
 * Tytul = nazwa pliku bez rozszerzenia. Opcjonalne linie "Capo: N"
 * na poczatku pliku ustawiaja kapodaster i nie trafiaja do tresci.
 */
export function parseSongFile(fileName: string, text: string): ParsedSongFile {
  const title = fileName.replace(/\.[^.]+$/, '').trim()
  const lines = text.replace(/^﻿/, '').replace(/\r\n?/g, '\n').split('\n')

  let capo = 0
  while (lines.length > 0) {
    const first = lines[0]
    const m = first.match(CAPO_RE)
    if (m) {
      capo = Math.min(11, parseInt(m[1], 10))
      lines.shift()
    } else if (!first.trim()) {
      lines.shift()
    } else {
      break
    }
  }

  const content = normalizeNotation(lines.join('\n').replace(/\s+$/, ''))
  return { title, content, capo }
}

/** Pliki zaczynajace sie od "_" (np. _UWAGI.txt) sa pomijane. */
export function isImportableFile(fileName: string): boolean {
  return /\.(txt|md|chordpro|cho)$/i.test(fileName) && !fileName.startsWith('_')
}
