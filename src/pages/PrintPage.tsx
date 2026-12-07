import { useLocation, useNavigate, useSearchParams } from 'react-router-dom'
import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, Printer } from 'lucide-react'
import { useSongsStore } from '@/store/songsStore'
import { useSetlistStore } from '@/store/setlistStore'
import { useSettingsStore } from '@/store/settingsStore'
import { isChordLine, isValidChord, toEuropeanNotation } from '@/utils/chords'
import SongRenderer from '@/components/SongRenderer'
import type { Song } from '@/types'

type PrintState = { ids?: string[]; title?: string }

function stripChords(content: string): string {
  return content
    .split('\n')
    .filter(l => !(l.trim() && isChordLine(l.trim())))
    .map(l => l.replace(/\[([^\]\s]+)\]/g, (m, c: string) => (isValidChord(c) ? '' : m)))
    .join('\n')
}

/**
 * Strona do druku / zapisu PDF.
 *   /print?song=ID        jedna piosenka
 *   /print?setlist=ID     cala setlista
 *   /print?ids=a,b,c      wybrane piosenki (albo state.ids z nawigacji)
 */
export default function PrintPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const [params] = useSearchParams()
  const songs = useSongsStore(s => s.songs)
  const setlists = useSetlistStore(s => s.setlists)
  const loadSetlists = useSetlistStore(s => s.loadSetlists)
  const notation = useSettingsStore(s => s.chordNotation)

  const songId = params.get('song')
  const setlistId = params.get('setlist')
  const state = (location.state ?? {}) as PrintState

  useEffect(() => {
    if (setlistId && setlists.length === 0) loadSetlists()
  }, [setlistId, setlists.length, loadSetlists])

  const { title, list } = useMemo((): { title: string; list: Song[] } => {
    const byId = new Map(songs.map(s => [s.id, s]))
    const pick = (ids: string[]) => ids.map(id => byId.get(id)).filter((s): s is Song => !!s)
    if (songId) {
      const s = byId.get(songId)
      return { title: s?.title ?? '', list: s ? [s] : [] }
    }
    if (setlistId) {
      const sl = setlists.find(x => x.id === setlistId)
      return { title: sl?.name ?? 'Setlista', list: sl ? pick(sl.songIds) : [] }
    }
    const ids = state.ids ?? (params.get('ids')?.split(',').filter(Boolean) ?? [])
    return { title: state.title ?? params.get('title') ?? 'Śpiewnik', list: pick(ids) }
  }, [songs, setlists, songId, setlistId, state.ids, state.title, params])

  const single = list.length === 1
  const [fontSize, setFontSize] = useState(14)
  const [showChords, setShowChords] = useState(true)
  const [pageBreaks, setPageBreaks] = useState(true)
  const [showToc, setShowToc] = useState(!single)
  const [titlesOnly, setTitlesOnly] = useState(false)

  useEffect(() => { setShowToc(!single) }, [single])

  useEffect(() => {
    const prev = document.title
    if (title) document.title = title
    return () => { document.title = prev }
  }, [title])

  const keyLabel = (s: Song) => {
    const k = s.currentKey ?? s.originalKey
    if (!k) return null
    return notation === 'european' ? toEuropeanNotation(k) : k
  }

  const chk = 'flex items-center gap-1.5 text-sm cursor-pointer select-none'

  return (
    <div className="print-root min-h-screen bg-white text-black">
      <div className="no-print sticky top-0 z-10 bg-gray-50 border-b border-gray-200 px-4 py-3">
        <div className="max-w-3xl mx-auto flex flex-wrap items-center gap-x-4 gap-y-2">
          <button onClick={() => navigate(-1)} className="p-2 -ml-2 rounded-lg hover:bg-gray-200">
            <ArrowLeft size={20} />
          </button>
          <button
            onClick={() => window.print()}
            disabled={list.length === 0}
            className="flex items-center gap-2 px-4 py-2 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white rounded-xl font-semibold text-sm"
          >
            <Printer size={16} /> Drukuj / Zapisz PDF
          </button>
          <label className={chk}>
            Czcionka
            <select value={fontSize} onChange={e => setFontSize(Number(e.target.value))}
                    className="bg-white border border-gray-300 rounded-lg px-1.5 py-1">
              {[10, 11, 12, 13, 14, 16, 18, 20].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className={chk}>
            <input type="checkbox" checked={showChords} onChange={e => setShowChords(e.target.checked)} className="accent-amber-500" />
            Akordy
          </label>
          {!single && (
            <>
              <label className={chk}>
                <input type="checkbox" checked={pageBreaks} onChange={e => setPageBreaks(e.target.checked)} className="accent-amber-500" />
                Każda na nowej stronie
              </label>
              <label className={chk}>
                <input type="checkbox" checked={showToc} onChange={e => setShowToc(e.target.checked)} className="accent-amber-500" />
                Spis treści
              </label>
              <label className={chk}>
                <input type="checkbox" checked={titlesOnly} onChange={e => setTitlesOnly(e.target.checked)} className="accent-amber-500" />
                Tylko lista tytułów
              </label>
            </>
          )}
        </div>
        <p className="max-w-3xl mx-auto mt-2 text-xs text-gray-500">
          Aby zapisać PDF, w oknie drukowania wybierz drukarkę „Zapisz jako PDF”.
        </p>
      </div>

      <main className="max-w-3xl mx-auto px-6 py-6 print:p-0 print:max-w-none">
        {list.length === 0 && (
          <p className="no-print text-gray-500 text-center py-16">Brak piosenek do wydruku.</p>
        )}

        {list.length > 0 && (titlesOnly || (showToc && !single)) && (
          <section className={titlesOnly ? '' : 'print-avoid-break'}>
            <h1 className="text-2xl font-bold mb-1">{title}</h1>
            <p className="text-sm text-gray-600 mb-4">{list.length} piosenek</p>
            <ol className="list-decimal pl-6 space-y-0.5" style={{ fontSize }}>
              {list.map(s => (
                <li key={s.id}>
                  <span className="font-semibold">{s.title}</span>
                  {s.artist && <span className="text-gray-600"> — {s.artist}</span>}
                  {s.capo > 0 && <span className="text-gray-600"> (capo {s.capo})</span>}
                </li>
              ))}
            </ol>
          </section>
        )}

        {!titlesOnly && list.map((s, idx) => {
          const breakBefore = pageBreaks ? (idx > 0 || (showToc && !single)) : false
          const key = keyLabel(s)
          return (
            <article
              key={s.id}
              className={`print-song ${breakBefore ? 'print-break' : ''} ${idx > 0 ? 'mt-10' : ''} ${pageBreaks ? 'print:mt-0' : ''}`}
            >
              <header className="mb-3 border-b border-gray-300 pb-2">
                <h2 className="font-bold" style={{ fontSize: fontSize * 1.6 }}>
                  {!single && <span className="text-gray-500 mr-2">{idx + 1}.</span>}
                  {s.title}
                </h2>
                <p className="text-gray-600" style={{ fontSize: fontSize * 0.9 }}>
                  {[s.artist, s.capo > 0 ? `Capo ${s.capo}` : null, key ? `Tonacja ${key}` : null]
                    .filter(Boolean).join(' · ')}
                </p>
              </header>
              <SongRenderer
                content={showChords ? s.content : stripChords(s.content)}
                fontSize={fontSize}
                chordColorOverride="#000000"
                lyricsColorOverride="#000000"
              />
            </article>
          )
        })}
      </main>
    </div>
  )
}
