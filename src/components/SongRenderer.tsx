import { isChordLine, parseLine, contentToEuropean } from '@/utils/chords'
import { useSettingsStore } from '@/store/settingsStore'

interface Props {
  content: string
  fontSize: number
  chordOffset?: number  // kept for API compat
  // Nadpisania kolorow (np. do druku: czarny tekst na bialym tle)
  chordColorOverride?: string
  lyricsColorOverride?: string
}

export type Segment = { chord?: string; text: string }

export function parseChordSegments(chordLine: string, lyricLine: string): Segment[] {
  const positions: Array<{ chord: string; pos: number }> = []
  const re = /\S+/g
  let m: RegExpExecArray | null
  while ((m = re.exec(chordLine)) !== null) {
    // Kolumna akordu jest brana dokladnie taka jak w zrodle - bez przyklejania
    // do poczatku slowa, zeby akord miedzy slowami tez trafil we wlasciwe miejsce
    positions.push({ chord: m[0], pos: Math.min(m.index, lyricLine.length) })
  }
  if (positions.length === 0) return [{ text: lyricLine }]

  const grouped = new Map<number, string[]>()
  for (const { chord, pos } of positions) {
    if (!grouped.has(pos)) grouped.set(pos, [])
    grouped.get(pos)!.push(chord)
  }
  const snapped: Array<{ chord: string; pos: number }> = Array.from(grouped.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([pos, chords]) => ({ pos, chord: chords.join(' ') }))

  const segments: Segment[] = []
  if (snapped[0].pos > 0) {
    segments.push({ text: lyricLine.slice(0, snapped[0].pos) })
  }
  for (let i = 0; i < snapped.length; i++) {
    const { chord, pos } = snapped[i]
    const nextPos = i + 1 < snapped.length ? snapped[i + 1].pos : undefined
    const text = nextPos !== undefined ? lyricLine.slice(pos, nextPos) : lyricLine.slice(pos)
    segments.push({ chord, text })
  }
  return segments
}

// Renderuje akord+tekst trzymajac tekst jako jedna ciagle linie
// (unika kolapsowania spacji przy granicy inline-block)
// Akordy sa pozycjonowane absolutnie uzywajac jednostek 'ch' (1ch = szerokosc znaku monospace)
function ChordLyricLine({
  segments,
  fontSize,
  chordColor,
  lyricsColor,
}: {
  segments: Segment[]
  fontSize: number
  chordColor?: string
  lyricsColor?: string
}) {
  const lyricText = segments.map(s => s.text).join('')

  let charCount = 0
  const chords: Array<{ chord: string; pos: number }> = []
  for (const seg of segments) {
    if (seg.chord) chords.push({ chord: seg.chord, pos: charCount })
    charCount += seg.text.length
  }

  return (
    <div className="relative mb-2" style={{ paddingTop: `${fontSize * 1.4}px` }}>
      {chords.map((c, ci) => (
        <span
          key={ci}
          className="absolute font-mono font-bold whitespace-nowrap leading-none"
          style={{ top: 0, left: `${c.pos}ch`, fontSize, color: chordColor }}
        >
          {c.chord}
        </span>
      ))}
      <span className="whitespace-pre-wrap" style={{ fontSize, color: lyricsColor || undefined }}>
        {lyricText}
      </span>
    </div>
  )
}

export default function SongRenderer({ content, fontSize, chordColorOverride, lyricsColorOverride }: Props) {
  const chordNotation = useSettingsStore(s => s.chordNotation)
  const settingsChordColor = useSettingsStore(s => s.chordColor)
  const settingsLyricsColor = useSettingsStore(s => s.lyricsColor)
  const chordColor = chordColorOverride ?? settingsChordColor
  const lyricsColor = lyricsColorOverride ?? settingsLyricsColor

  const displayContent = chordNotation === 'european' ? contentToEuropean(content) : content
  const originalLines = content.split('\n')
  const lines = displayContent.split('\n')

  const elements: React.ReactNode[] = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const origLine = originalLines[i] ?? line
    const trimmed = line.trim()
    const origTrimmed = origLine.trim()

    if (!trimmed) {
      elements.push(<div key={i} className="h-4" />)
      i++; continue
    }

    if (/^\[.+\]$/.test(trimmed) && !trimmed.slice(1, -1).match(/^[A-G][b#]?/)) {
      elements.push(
        <p key={i} className="font-bold uppercase tracking-widest mt-4 mb-1"
           style={{ fontSize: fontSize * 0.7, color: chordColor }}>
          {trimmed.slice(1, -1)}
        </p>
      )
      i++; continue
    }

    if (isChordLine(origTrimmed)) {
      // Zachowujemy oryginalne wciecie (bez trim na poczatku) - pozycje akordow
      // sa liczone wzgledem tej linii i musza sie zgadzac z kolumnami linii tekstu
      const chordLines: string[] = [line]
      let j = i + 1
      while (
        j < lines.length &&
        lines[j].trim() &&
        isChordLine((originalLines[j] ?? lines[j]).trim())
      ) {
        chordLines.push(lines[j])
        j++
      }

      const nextOrigLine = originalLines[j]
      const nextDispLine = lines[j]
      const hasLyric = nextDispLine !== undefined
        && nextDispLine.trim()
        && !isChordLine((nextOrigLine ?? nextDispLine).trim())

      if (hasLyric) {
        // Poprzednie linie akordow (jesli > 1) wyswietl osobno nad tekstem
        for (let k = 0; k < chordLines.length - 1; k++) {
          elements.push(
            <div key={`cpre-${i}-${k}`}
                 className="font-mono font-bold whitespace-pre-wrap"
                 style={{ fontSize, color: chordColor }}>
              {chordLines[k]}
            </div>
          )
        }
        const segments = parseChordSegments(chordLines[chordLines.length - 1], nextDispLine)
        elements.push(
          <ChordLyricLine
            key={i}
            segments={segments}
            fontSize={fontSize}
            chordColor={chordColor}
            lyricsColor={lyricsColor}
          />
        )
        i = j + 1; continue
      }

      for (let k = 0; k < chordLines.length; k++) {
        elements.push(
          <div key={`c-${i}-${k}`}
               className="font-mono font-bold whitespace-pre-wrap mb-1"
               style={{ fontSize, color: chordColor }}>
            {chordLines[k]}
          </div>
        )
      }
      i = j; continue
    }

    if (line.includes('[')) {
      const tokens = parseLine(line)
      elements.push(
        <div key={i} className="mb-1">
          <div
            className="font-mono font-bold leading-none whitespace-pre-wrap"
            style={{ fontSize: fontSize * 0.85, color: chordColor }}
          >
            {tokens.map((t, ti) =>
              t.type === 'chord'
                ? <span key={ti}>{t.value} </span>
                : <span key={ti} className="invisible" aria-hidden>{t.value.replace(/./g, ' ')}</span>
            )}
          </div>
          <p className="leading-snug" style={{ fontSize, color: lyricsColor || undefined }}>
            {tokens.map((t, ti) =>
              t.type === 'text' ? <span key={ti}>{t.value}</span> : null
            )}
          </p>
        </div>
      )
      i++; continue
    }

    elements.push(
      <p key={i} className="leading-snug mb-1 whitespace-pre-wrap"
         style={{ fontSize, color: lyricsColor || undefined }}>
        {line}
      </p>
    )
    i++
  }

  return <div className="font-mono overflow-x-hidden">{elements}</div>
}
