'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import type { LocationPickerMapProps } from './LocationPickerMap'

const LeafletMap = dynamic(() => import('./LocationPickerMap'), {
  ssr: false,
}) as unknown as React.ComponentType<LocationPickerMapProps>

type LatLng = { lat: number; lng: number }

type NominatimResult = {
  place_id: number | string
  display_name: string
  lat: string
  lon: string
}

export interface LocationPickerValue {
  latitude: number | null
  longitude: number | null
  place_id: string | null
  map_url: string | null
}

interface LocationPickerProps {
  initial?: LocationPickerValue
  onChange: (value: LocationPickerValue) => void
  externalQuery?: string
  autoSearchExternalQuery?: boolean
}

function buildMapUrl(lat: number, lng: number) {
  // Works without any API key.
  return `https://www.google.com/maps?q=${lat},${lng}`
}

export default function LocationPicker({
  initial,
  onChange,
  externalQuery,
  autoSearchExternalQuery = false,
}: LocationPickerProps) {
  const [query, setQuery] = useState('')
  const [searching, setSearching] = useState(false)
  const [results, setResults] = useState<NominatimResult[]>([])
  const [error, setError] = useState<string | null>(null)
  const [searchCenter, setSearchCenter] = useState<LatLng | null>(null)

  const didMountRef = useRef(false)
  const lastAutoQueryRef = useRef<string | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const activeSearchIdRef = useRef(0)

  const [selected, setSelected] = useState<LocationPickerValue>(() => ({
    latitude: initial?.latitude ?? null,
    longitude: initial?.longitude ?? null,
    place_id: initial?.place_id ?? null,
    map_url: initial?.map_url ?? null,
  }))

  const center = useMemo<LatLng>(() => {
    if (selected.latitude != null && selected.longitude != null) {
      return { lat: selected.latitude, lng: selected.longitude }
    }
    if (searchCenter) return searchCenter
    // Default: Colombo-ish; adjust later if needed.
    return { lat: 6.9271, lng: 79.8612 }
  }, [selected.latitude, selected.longitude, searchCenter])

  useEffect(() => {
    onChange(selected)
  }, [selected, onChange])

  const selectLatLng = (lat: number, lng: number, placeId?: string | null) => {
    const url = buildMapUrl(lat, lng)
    setSelected({
      latitude: lat,
      longitude: lng,
      place_id: placeId ?? null,
      map_url: url,
    })
  }

  const performSearch = async (q: string, searchId: number) => {
    const url = new URL('https://nominatim.openstreetmap.org/search')
    url.searchParams.set('q', q)
    url.searchParams.set('format', 'json')
    url.searchParams.set('limit', '6')

    const res = await fetch(url.toString(), {
      headers: {
        // Nominatim usage policy asks for a User-Agent/Referer. Browsers restrict User-Agent,
        // so we provide a simple Accept header and keep requests modest.
        Accept: 'application/json',
      },
    })

    if (!res.ok) throw new Error(`Search failed (${res.status})`)

    const json = (await res.json()) as NominatimResult[]

    // Ignore results from stale searches.
    if (searchId !== activeSearchIdRef.current) return null

    setResults(json)
    if (json.length > 0) {
      const first = json[0]
      setSearchCenter({ lat: Number(first.lat), lng: Number(first.lon) })
      setError(null)
    }

    return json
  }

  const buildCommaFallbackQueries = (input: string) => {
    const parts = input
      .split(',')
      .map((p) => p.trim())
      .filter(Boolean)

    if (parts.length <= 1) return [input.trim()].filter(Boolean)

    const queries: string[] = []
    for (let start = 0; start < parts.length; start++) {
      const candidate = parts.slice(start).join(', ').trim()
      if (candidate) queries.push(candidate)
    }
    return queries
  }

  const handleSearch = async (overrideQuery?: string) => {
    const q = (overrideQuery ?? query).trim()
    if (!q) return

    const searchId = ++activeSearchIdRef.current
    setSearching(true)
    setError(null)

    try {
      const json = await performSearch(q, searchId)
      if (!json) return
      if (json.length === 0) setError('No locations found')
    } catch (e: any) {
      if (searchId !== activeSearchIdRef.current) return
      setError(e?.message || 'Search failed')
    } finally {
      if (searchId === activeSearchIdRef.current) setSearching(false)
    }
  }

  const handleAutoSearchWithFallback = async (rawQuery: string) => {
    const q = rawQuery.trim()
    if (!q) return

    const searchId = ++activeSearchIdRef.current
    setSearching(true)
    setError(null)

    const candidates = buildCommaFallbackQueries(q)
    try {
      for (const candidate of candidates) {
        const json = await performSearch(candidate, searchId)
        if (!json) return // stale
        if (json.length > 0) return
      }

      if (searchId !== activeSearchIdRef.current) return
      setResults([])
      setError('No locations found')
    } catch (e: any) {
      if (searchId !== activeSearchIdRef.current) return
      setError(e?.message || 'Search failed')
    } finally {
      if (searchId === activeSearchIdRef.current) setSearching(false)
    }
  }

  // Auto-search when the Address textarea changes.
  useEffect(() => {
    const nextQuery = (externalQuery ?? '').trim()

    if (!didMountRef.current) {
      didMountRef.current = true
      // Keep the search box in sync for edit flows, but don't auto-hit the API on mount.
      if (nextQuery) setQuery(nextQuery)
      return
    }

    if (!autoSearchExternalQuery) return

    // Keep the search input synced to the address.
    setQuery(nextQuery)

    // Avoid noisy requests.
    if (nextQuery.length < 4) return

    // Prevent repeated calls for the same query.
    const normalized = nextQuery.toLowerCase()
    if (lastAutoQueryRef.current === normalized) return
    lastAutoQueryRef.current = normalized

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    debounceTimerRef.current = setTimeout(() => {
      handleAutoSearchWithFallback(nextQuery)
    }, 700)

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current)
    }
  }, [externalQuery, autoSearchExternalQuery])

  return (
    <div className="space-y-3">
      <div className="flex gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search location (e.g., Galle Face, Colombo)"
          className="flex-1 rounded-md border-zinc-300 dark:border-zinc-700 dark:bg-zinc-800 dark:text-white shadow-sm focus:border-indigo-500 focus:ring-indigo-500 sm:text-sm p-2 border"
        />
        <button
          type="button"
          onClick={() => handleSearch()}
          disabled={searching}
          className="px-3 py-2 rounded-md bg-indigo-600 hover:bg-indigo-700 text-white text-sm disabled:opacity-50"
        >
          {searching ? 'Searching…' : 'Search'}
        </button>
      </div>

      {results.length > 0 ? (
        <div className="grid gap-2">
          {results.map((r) => (
            <button
              key={String(r.place_id)}
              type="button"
              onClick={() => selectLatLng(Number(r.lat), Number(r.lon), String(r.place_id))}
              className="text-left p-2 rounded-md border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
            >
              <div className="text-sm text-zinc-900 dark:text-white line-clamp-2">{r.display_name}</div>
              <div className="text-xs text-zinc-500">{Number(r.lat).toFixed(5)}, {Number(r.lon).toFixed(5)}</div>
            </button>
          ))}
        </div>
      ) : null}

      {error ? <div className="text-xs text-red-600">{error}</div> : null}

      <div className="h-72 rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700">
        <LeafletMap
          center={center}
          selected={selected}
          onPick={(lat: number, lng: number) => selectLatLng(lat, lng, selected.place_id)}
        />
      </div>

      <div className="text-xs text-zinc-500">
        Tip: search, then click the map to fine-tune the pin.
      </div>

      {selected.map_url ? (
        <a
          href={selected.map_url}
          target="_blank"
          rel="noreferrer"
          className="inline-block text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
        >
          Open in Maps
        </a>
      ) : null}
    </div>
  )
}
