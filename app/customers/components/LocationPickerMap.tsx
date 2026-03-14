'use client'

import 'leaflet/dist/leaflet.css'
import { MapContainer, TileLayer, CircleMarker, useMap, useMapEvents } from 'react-leaflet'
import type { LeafletMouseEvent } from 'leaflet'
import { useEffect } from 'react'

type LatLng = { lat: number; lng: number }

type Selected = {
  latitude: number | null
  longitude: number | null
}

export interface LocationPickerMapProps {
  center: LatLng
  selected: Selected
  onPick: (lat: number, lng: number) => void
}

function ClickToPick({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e: LeafletMouseEvent) {
      onPick(e.latlng.lat, e.latlng.lng)
    },
  })

  return null
}

function Recenter({ center }: { center: LatLng }) {
  const map = useMap()
  useEffect(() => {
    map.setView(center)
  }, [map, center])
  return null
}

export default function LocationPickerMap({
  center,
  selected,
  onPick,
}: LocationPickerMapProps) {
  const markerPos =
    selected.latitude != null && selected.longitude != null
      ? ({ lat: selected.latitude, lng: selected.longitude } as LatLng)
      : null

  return (
    <MapContainer
      center={center}
      zoom={13}
      scrollWheelZoom
      style={{ height: '100%', width: '100%' }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <Recenter center={center} />

      <ClickToPick onPick={onPick} />

      {markerPos ? (
        <CircleMarker
          center={markerPos}
          radius={10}
          pathOptions={{ color: '#4f46e5', fillColor: '#4f46e5', fillOpacity: 0.35 }}
        />
      ) : null}
    </MapContainer>
  )
}
