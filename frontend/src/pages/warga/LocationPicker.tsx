
import { useEffect, useState } from 'react'
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet'
import L from 'leaflet'
import { LocateFixed, MapPin } from 'lucide-react'

import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png'
import markerIcon from 'leaflet/dist/images/marker-icon.png'
import markerShadow from 'leaflet/dist/images/marker-shadow.png'

import 'leaflet/dist/leaflet.css'
import './LocationPicker.css'

type LocationPickerProps = {
  latitude: number | null
  longitude: number | null
  onChange: (latitude: number, longitude: number) => void
}

const defaultCenter: L.LatLngExpression = [-2.5, 118]

const defaultMarkerIcon = L.icon({
  iconRetinaUrl: markerIcon2x,
  iconUrl: markerIcon,
  shadowUrl: markerShadow,
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41],
})

type MapClickHandlerProps = {
  onSelect: (latitude: number, longitude: number) => void
}

function MapClickHandler({ onSelect }: MapClickHandlerProps) {
  useMapEvents({
    click(event) {
      onSelect(event.latlng.lat, event.latlng.lng)
    },
  })

  return null
}

type MapCenterUpdaterProps = {
  position: [number, number] | null
}

function MapCenterUpdater({ position }: MapCenterUpdaterProps) {
  const map = useMap()

  useEffect(() => {
    if (position) {
      map.flyTo(position, 16, {
        duration: 0.8,
      })
    }
  }, [map, position])

  return null
}

function LocationPicker({
  latitude,
  longitude,
  onChange,
}: LocationPickerProps) {
  const [loadingGPS, setLoadingGPS] = useState(false)
  const [error, setError] = useState('')

  const position: [number, number] | null =
    latitude !== null && longitude !== null
      ? [latitude, longitude]
      : null

  const handleGPS = () => {
    if (!navigator.geolocation) {
      setError('Browser tidak mendukung fitur GPS.')
      return
    }

    setLoadingGPS(true)
    setError('')

    navigator.geolocation.getCurrentPosition(
      (result) => {
        onChange(
          result.coords.latitude,
          result.coords.longitude,
        )
        setLoadingGPS(false)
      },
      (gpsError) => {
        if (gpsError.code === 1) {
          setError('Izin lokasi ditolak. Izinkan akses lokasi pada browser.')
        } else if (gpsError.code === 2) {
          setError('Lokasi tidak berhasil ditemukan. Coba lagi.')
        } else {
          setError('GPS terlalu lama merespons. Silakan coba lagi.')
        }

        setLoadingGPS(false)
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      },
    )
  }

  const handleMapSelect = (
    selectedLatitude: number,
    selectedLongitude: number,
  ) => {
    onChange(selectedLatitude, selectedLongitude)
    setError('')
  }

  return (
    <section className="location-picker">
      <div className="location-picker-heading">
        <span>
          Pilih titik lokasi pada peta atau gunakan GPS.
        </span>

        <button
          type="button"
          className="location-gps-button"
          onClick={handleGPS}
          disabled={loadingGPS}
        >
          <LocateFixed size={16} />
          {loadingGPS ? 'Mencari lokasi...' : 'Lokasi saya'}
        </button>
      </div>

      <div className="location-picker-map-shell">
        <MapContainer
          center={position ?? defaultCenter}
          zoom={position ? 16 : 5}
          scrollWheelZoom
          className="location-picker-map"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <MapClickHandler onSelect={handleMapSelect} />
          <MapCenterUpdater position={position} />

          {position && (
            <Marker
              position={position}
              icon={defaultMarkerIcon}
            />
          )}
        </MapContainer>
      </div>

      <div className="location-picker-info">
        {position ? (
          <>
            <MapPin size={17} />
            <div>
              <strong>Titik lokasi berhasil dipilih</strong>
              <span>
                Latitude: {latitude?.toFixed(6)} | Longitude:{' '}
                {longitude?.toFixed(6)}
              </span>
            </div>
          </>
        ) : (
          <span>
            Belum ada titik lokasi. Tekan tombol Lokasi saya
            atau pilih langsung pada peta.
          </span>
        )}
      </div>

      {error && (
        <p className="location-picker-error" role="alert">
          {error}
        </p>
      )}
    </section>
  )
}

export default LocationPicker
