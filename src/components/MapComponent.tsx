import { useMemo, useCallback, useState, useEffect } from 'react';
import { GoogleMap, useJsApiLoader, Marker, InfoWindow } from '@react-google-maps/api';
import { Worker } from '../types';

interface MapComponentProps {
  workers: Worker[];
  userLocation?: { lat: number; lng: number };
  userAreaName?: string;
  onSelectWorker: (worker: Worker) => void;
  selectedWorker: Worker | null;
}

const mapContainerStyle = {
  width: '100%',
  height: '300px',
  borderRadius: '1.5rem',
};

const MapComponent = ({ workers, userLocation, userAreaName, onSelectWorker, selectedWorker }: MapComponentProps) => {
  const { isLoaded } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: (import.meta as any).env.VITE_GOOGLE_MAPS_API_KEY || '',
  });

  const [showUserLabel, setShowUserLabel] = useState(false);

  const center = useMemo(() => {
    if (userLocation) return userLocation;
    if (workers.length > 0) return workers[0].location;
    return { lat: 0, lng: 0 };
  }, [userLocation, workers]);

  const options = useMemo(() => ({
    disableDefaultUI: true,
    zoomControl: true,
    styles: [
      {
        "featureType": "all",
        "elementType": "geometry.fill",
        "stylers": [
          { "weight": "2.00" }
        ]
      },
      {
        "featureType": "all",
        "elementType": "geometry.stroke",
        "stylers": [
          { "color": "#9c9c9c" }
        ]
      },
      {
        "featureType": "all",
        "elementType": "labels.text",
        "stylers": [
          { "visibility": "on" }
        ]
      },
      {
        "featureType": "landscape",
        "elementType": "all",
        "stylers": [
          { "color": "#f2f2f2" }
        ]
      },
      {
        "featureType": "landscape",
        "elementType": "geometry.fill",
        "stylers": [
          { "color": "#ffffff" }
        ]
      },
      {
        "featureType": "landscape.man_made",
        "elementType": "geometry.fill",
        "stylers": [
          { "color": "#ffffff" }
        ]
      },
      {
        "featureType": "poi",
        "elementType": "all",
        "stylers": [
          { "visibility": "off" }
        ]
      },
      {
        "featureType": "road",
        "elementType": "all",
        "stylers": [
          { "saturation": -100 },
          { "lightness": 45 }
        ]
      },
      {
        "featureType": "road",
        "elementType": "geometry.fill",
        "stylers": [
          { "color": "#eeeeee" }
        ]
      },
      {
        "featureType": "road",
        "elementType": "labels.text.fill",
        "stylers": [
          { "color": "#7b7b7b" }
        ]
      },
      {
        "featureType": "road",
        "elementType": "labels.text.stroke",
        "stylers": [
          { "color": "#ffffff" }
        ]
      },
      {
        "featureType": "road.highway",
        "elementType": "all",
        "stylers": [
          { "visibility": "simplified" }
        ]
      },
      {
        "featureType": "road.arterial",
        "elementType": "labels.icon",
        "stylers": [
          { "visibility": "off" }
        ]
      },
      {
        "featureType": "transit",
        "elementType": "all",
        "stylers": [
          { "visibility": "off" }
        ]
      },
      {
        "featureType": "water",
        "elementType": "all",
        "stylers": [
          { "color": "#46bcec" },
          { "visibility": "on" }
        ]
      },
      {
        "featureType": "water",
        "elementType": "geometry.fill",
        "stylers": [
          { "color": "#c8d7d4" }
        ]
      },
      {
        "featureType": "water",
        "elementType": "labels.text.fill",
        "stylers": [
          { "color": "#070707" }
        ]
      },
      {
        "featureType": "water",
        "elementType": "labels.text.stroke",
        "stylers": [
          { "color": "#ffffff" }
        ]
      }
    ]
  }), []);

  const [map, setMap] = useState<google.maps.Map | null>(null);

  const onLoad = useCallback((mapInstance: google.maps.Map) => {
    setMap(mapInstance);
  }, []);

  useEffect(() => {
    if (map && workers.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      workers.forEach(w => bounds.extend(w.location));
      if (userLocation) bounds.extend(userLocation);
      map.fitBounds(bounds);
    }
  }, [map, workers, userLocation]);

  if (!isLoaded) return <div className="h-[300px] w-full bg-natural-200 rounded-3xl animate-pulse flex items-center justify-center font-bold text-muted uppercase text-[10px]">Loading Map...</div>;

  return (
    <GoogleMap
      mapContainerStyle={mapContainerStyle}
      center={center}
      zoom={13}
      options={options}
      onLoad={onLoad}
    >
      {userLocation && (
        <>
          <Marker
            position={userLocation}
            onClick={() => setShowUserLabel(true)}
            icon={{
              path: window.google.maps.SymbolPath.CIRCLE,
              scale: 8,
              fillColor: "#3B82F6",
              fillOpacity: 1,
              strokeWeight: 3,
              strokeColor: "#FFFFFF",
            }}
            title="Your Location"
          />
          {showUserLabel && (
            <InfoWindow
              position={userLocation}
              onCloseClick={() => setShowUserLabel(false)}
            >
              <div className="p-1">
                <p className="font-bold text-natural-900 text-xs">Your Current Location</p>
                <p className="text-[10px] text-primary font-bold mt-1 uppercase tracking-widest">{userAreaName || 'Finding LGA/State...'}</p>
              </div>
            </InfoWindow>
          )}
        </>
      )}

      {workers.map((worker) => (
        <Marker
          key={worker.id}
          position={worker.location}
          onClick={() => onSelectWorker(worker)}
          icon={{
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 10,
            fillColor: "#F59E0B",
            fillOpacity: 1,
            strokeWeight: 2,
            strokeColor: "#FFFFFF",
          }}
          label={{
            text: worker.name[0],
            color: "white",
            fontWeight: "bold",
            fontSize: "12px"
          }}
        />
      ))}

      {selectedWorker && (
        <InfoWindow
          position={selectedWorker.location}
          onCloseClick={() => onSelectWorker(null as any)}
        >
          <div className="p-1 min-w-[120px]">
            <p className="font-bold text-natural-900 border-b border-natural-200 pb-1 mb-1">{selectedWorker.name}</p>
            <p className="text-[10px] text-muted uppercase font-black tracking-tight">{selectedWorker.skill || 'Specialist'}</p>
            <div className="flex items-center gap-1 mt-1">
              <span className="text-yellow-500 font-bold">★</span>
              <span className="text-xs font-bold">{selectedWorker.rating}</span>
            </div>
          </div>
        </InfoWindow>
      )}
    </GoogleMap>
  );
};

export default MapComponent;
