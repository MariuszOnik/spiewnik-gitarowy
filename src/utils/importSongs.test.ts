import { describe, it, expect } from 'vitest'
import { parseSongFile, isImportableFile } from './importSongs'

describe('parseSongFile', () => {
  it('uses file name as title and keeps content', () => {
    const r = parseSongFile('Cicha noc.txt', '[Zwrotka 1]\nG\nCicha noc, święta noc,\n')
    expect(r.title).toBe('Cicha noc')
    expect(r.capo).toBe(0)
    expect(r.content).toBe('[Zwrotka 1]\nG\nCicha noc, święta noc,')
  })

  it('reads capo header and strips it from content', () => {
    const r = parseSongFile('Gdy śliczna Panna.txt', 'Capo: 3\n\n[Zwrotka 1]\nC   Am\nGdy śliczna')
    expect(r.capo).toBe(3)
    expect(r.content.startsWith('[Zwrotka 1]')).toBe(true)
  })

  it('accepts Polish header and CRLF line endings', () => {
    const r = parseSongFile('x.txt', 'Kapodaster 4\r\nC\r\nTekst')
    expect(r.capo).toBe(4)
    expect(r.content).toBe('C\nTekst')
  })

  it('does not treat a lyric line as capo header', () => {
    const r = parseSongFile('x.txt', 'Capo na trzecim progu\nTekst')
    expect(r.capo).toBe(0)
    expect(r.content.startsWith('Capo na trzecim progu')).toBe(true)
  })
})

describe('isImportableFile', () => {
  it('skips notes files starting with underscore', () => {
    expect(isImportableFile('_UWAGI.txt')).toBe(false)
    expect(isImportableFile('Cicha noc.txt')).toBe(true)
    expect(isImportableFile('foto.jpg')).toBe(false)
  })
})
