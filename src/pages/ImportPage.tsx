import { useNavigate } from 'react-router-dom'
import { useMemo, useState } from 'react'
import { ArrowLeft, Upload, Check, AlertTriangle, FileText } from 'lucide-react'
import { useSongsStore } from '@/store/songsStore'
import { useAuthStore } from '@/store/authStore'
import { useSettingsStore } from '@/store/settingsStore'
import { parseSongFile, isImportableFile, type ParsedSongFile } from '@/utils/importSongs'
import { makeSongKey } from '@/utils/songKey'
import type { Genre, Language } from '@/types'

type Item = ParsedSongFile & { fileName: string; selected: boolean }

export default function ImportPage() {
  const navigate = useNavigate()
  const user = useAuthStore(s => s.user)
  const songs = useSongsStore(s => s.songs)
  const addSong = useSongsStore(s => s.addSong)
  const defaultFontSize = useSettingsStore(s => s.defaultFontSize)

  const [items, setItems] = useState<Item[]>([])
  const [artist, setArtist] = useState('Kolęda')
  const [tags, setTags] = useState('kolęda, święta')
  const [genre, setGenre] = useState<Genre | ''>('folk')
  const [language, setLanguage] = useState<Language | ''>('pl')
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const authorName: string =
    user?.user_metadata?.username ||
    (user?.email?.includes('@') ? user.email.split('@')[0] : user?.email) ||
    ''

  // Piosenki tego uzytkownika z tym samym tytulem i wykonawca juz istnieja
  const existingKeys = useMemo(() => new Set(
    songs.filter(s => s.authorId === user?.id).map(s => s.songKey ?? makeSongKey(s.title, s.artist))
  ), [songs, user?.id])

  const isDuplicate = (title: string) => existingKeys.has(makeSongKey(title, artist.trim() || 'Nieznany'))

  const onFiles = async (fileList: FileList | null) => {
    if (!fileList) return
    setDone(null)
    setError(null)
    const files = Array.from(fileList).filter(f => isImportableFile(f.name))
    const parsed = await Promise.all(files.map(async f => ({
      ...parseSongFile(f.name, await f.text()),
      fileName: f.name,
      selected: true,
    })))
    parsed.sort((a, b) => a.title.localeCompare(b.title, 'pl'))
    setItems(parsed)
  }

  const toggle = (idx: number) =>
    setItems(list => list.map((it, i) => i === idx ? { ...it, selected: !it.selected } : it))

  const toImport = items.filter(it => it.selected && !isDuplicate(it.title))

  const runImport = async () => {
    if (!user || toImport.length === 0) return
    setBusy(true)
    setError(null)
    let count = 0
    try {
      for (const it of toImport) {
        await addSong({
          title: it.title,
          artist: artist.trim() || 'Nieznany',
          genre: genre || undefined,
          language: language || undefined,
          capo: it.capo,
          tags: tags.split(',').map(t => t.trim()).filter(Boolean),
          content: it.content,
          isFavorite: false,
          scrollSpeed: 50,
          fontSize: defaultFontSize,
          authorId: user.id,
          authorName,
        })
        count++
      }
      setDone(count)
      setItems([])
    } catch (e) {
      setError(`Zaimportowano ${count} z ${toImport.length}. Błąd: ${e instanceof Error ? e.message : String(e)}`)
    } finally {
      setBusy(false)
    }
  }

  if (!user) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-3 px-6 text-center">
        <p className="text-gray-500">Import piosenek wymaga zalogowania.</p>
        <button onClick={() => navigate('/auth')} className="px-4 py-2 bg-amber-500 text-white rounded-xl font-semibold text-sm">
          Zaloguj się
        </button>
      </div>
    )
  }

  const inputCls = 'w-full bg-gray-100 dark:bg-gray-800 rounded-xl px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-amber-500'

  return (
    <div className="min-h-screen bg-white dark:bg-gray-950">
      <header className="sticky top-0 z-10 bg-white dark:bg-gray-950 border-b border-gray-100 dark:border-gray-800 px-4 py-3">
        <div className="flex items-center gap-3 max-w-2xl mx-auto">
          <button onClick={() => navigate('/')} className="p-2 -ml-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800">
            <ArrowLeft size={20} />
          </button>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">Import piosenek z plików</h1>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 py-6 flex flex-col gap-5">
        <p className="text-sm text-gray-600 dark:text-gray-300">
          Wybierz pliki <code>.txt</code> (można zaznaczyć wiele naraz). Tytuł piosenki to nazwa pliku,
          a treść to akordy nad tekstem, tak jak w edytorze. Linia <code>Capo: 3</code> na początku pliku
          ustawia kapodaster. Pliki zaczynające się od <code>_</code> są pomijane.
        </p>

        <label className="flex items-center justify-center gap-2 px-4 py-6 border-2 border-dashed border-gray-300 dark:border-gray-700 rounded-2xl cursor-pointer hover:border-amber-500 text-gray-500 hover:text-amber-500 transition-colors">
          <Upload size={20} />
          <span className="font-semibold text-sm">Wybierz pliki</span>
          <input type="file" multiple accept=".txt,.md,.cho,.chordpro,text/plain" className="hidden"
                 onChange={e => { onFiles(e.target.files); e.target.value = '' }} />
        </label>

        {done !== null && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 text-sm">
            <Check size={18} /> Zaimportowano {done} piosenek.
            <button onClick={() => navigate('/')} className="ml-auto underline font-semibold">Pokaż listę</button>
          </div>
        )}
        {error && (
          <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 text-red-600 text-sm">
            <AlertTriangle size={18} /> {error}
          </div>
        )}

        {items.length > 0 && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="col-span-2">
                <label className="text-xs text-gray-500 mb-1 block">Wykonawca (dla wszystkich)</label>
                <input value={artist} onChange={e => setArtist(e.target.value)} className={inputCls} />
              </div>
              <div className="col-span-2">
                <label className="text-xs text-gray-500 mb-1 block">Tagi (po przecinku)</label>
                <input value={tags} onChange={e => setTags(e.target.value)} className={inputCls} />
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Gatunek</label>
                <select value={genre} onChange={e => setGenre(e.target.value as Genre | '')} className={inputCls}>
                  <option value="">—</option>
                  {['folk', 'rock', 'pop', 'country', 'blues', 'jazz', 'classical', 'other'].map(g =>
                    <option key={g} value={g}>{g}</option>)}
                </select>
              </div>
              <div>
                <label className="text-xs text-gray-500 mb-1 block">Język</label>
                <select value={language} onChange={e => setLanguage(e.target.value as Language | '')} className={inputCls}>
                  <option value="">—</option>
                  {['pl', 'en', 'de', 'fr', 'es', 'other'].map(l => <option key={l} value={l}>{l}</option>)}
                </select>
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              {items.map((it, idx) => {
                const dup = isDuplicate(it.title)
                return (
                  <label key={it.fileName}
                         className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border border-gray-100 dark:border-gray-800 ${dup ? 'opacity-50' : 'cursor-pointer'}`}>
                    <input type="checkbox" checked={it.selected && !dup} disabled={dup}
                           onChange={() => toggle(idx)} className="accent-amber-500" />
                    <FileText size={16} className="text-gray-400 flex-shrink-0" />
                    <span className="flex-1 min-w-0 truncate text-sm font-semibold text-gray-900 dark:text-white">{it.title}</span>
                    {it.capo > 0 && <span className="text-xs font-mono text-blue-500">Capo {it.capo}</span>}
                    {dup && <span className="text-xs text-gray-400">już masz</span>}
                  </label>
                )
              })}
            </div>

            <button
              onClick={runImport}
              disabled={busy || toImport.length === 0}
              className="px-4 py-3 bg-amber-500 hover:bg-amber-600 disabled:opacity-40 text-white rounded-xl font-semibold"
            >
              {busy ? 'Importuję…' : `Importuj ${toImport.length} piosenek`}
            </button>
          </>
        )}
      </div>
    </div>
  )
}
