import { useRef, useEffect, useState } from 'react';
import mapboxgl from 'mapbox-gl';
import ViteLog from '/vite.svg';
import 'mapbox-gl/dist/mapbox-gl.css';
// import droneImg from './assets/drone.png';
import './App.css';
import socket from './socket';

const INITIAL_CENTER = [35.9306, 31.9516];
const INITIAL_ZOOM = 10.12;
const LOCATIONS = {
  NewYork: { center: [-74.006, 40.7128], zoom: 10 },
  Paris: { center: [2.3522, 48.8566], zoom: 11 },
  Tokyo: { center: [139.6917, 35.6895], zoom: 11 },
  Dubai: { center: [55.2708, 25.2048], zoom: 11 },
  Amman: { center: [35.9306, 31.9516], zoom: 11 },
};
function App() {
  const [center, setCenter] = useState(INITIAL_CENTER);
  const [zoom, setZoom] = useState(INITIAL_ZOOM);
  const [hasMoved, setHasMoved] = useState(false);

  const mapRef = useRef();
  const mapContainerRef = useRef();

  useEffect(() => {
    mapboxgl.accessToken =
      'pk.eyJ1IjoiZW1yYW5hbG91bDkyIiwiYSI6ImNtZXA4d2RhazFiejEya3M4dG1id3Y5aXMifQ.ZztRcJEb53YiGzv6B_q7AQ';
    mapRef.current = new mapboxgl.Map({
      container: mapContainerRef.current,
      center,
      zoom,
      style: 'mapbox://styles/mapbox/dark-v11', // 🌍 Different style
    });
    mapRef.current.on('move', () => {
      // get the current center coordinates and zoom level from the map
      const mapCenter = mapRef.current.getCenter();
      const mapZoom = mapRef.current.getZoom();

      // update state
      setCenter([mapCenter.lng, mapCenter.lat]);
      setZoom(mapZoom);
      const moved =
        Math.abs(mapCenter.lng - INITIAL_CENTER[0]) > 0.0001 ||
        Math.abs(mapCenter.lat - INITIAL_CENTER[1]) > 0.0001 ||
        Math.abs(mapZoom - INITIAL_ZOOM) > 0.001;

      if (moved) setHasMoved(true);
    });
    new mapboxgl.Marker().setLngLat(INITIAL_CENTER).addTo(mapRef.current);

    new mapboxgl.Marker({ color: 'black', rotation: 45 })
      .setLngLat([12.65147, 55.608166])
      .addTo(mapRef.current);
    mapRef.current.on('load', () => {
      // mapRef.current.addSource('maine', {
      //   type: 'geojson',
      //   data: {
      //     type: 'Feature',
      //     geometry: {
      //       type: 'Polygon',
      //       // These coordinates outline Maine.
      //       coordinates: [
      //         [
      //           [-67.13734, 45.13745],
      //           [-66.96466, 44.8097],
      //           [-68.03252, 44.3252],
      //           [-69.06, 43.98],
      //           [-70.11617, 43.68405],
      //           [-70.64573, 43.09008],
      //           [-70.75102, 43.08003],
      //           [-70.79761, 43.21973],
      //           [-70.98176, 43.36789],
      //           [-70.94416, 43.46633],
      //           [-71.08482, 45.30524],
      //           [-70.66002, 45.46022],
      //           [-70.30495, 45.91479],
      //           [-70.00014, 46.69317],
      //           [-69.23708, 47.44777],
      //           [-68.90478, 47.18479],
      //           [-68.2343, 47.35462],
      //           [-67.79035, 47.06624],
      //           [-67.79141, 45.70258],
      //           [-67.13734, 45.13745],
      //         ],
      //       ],
      //     },
      //   },
      // });
      // mapRef.current.addLayer({
      //   id: 'maine',
      //   type: 'fill',
      //   source: 'maine',
      //   layout: {},
      //   paint: {
      //     'fill-color': '#0080ff',
      //     'fill-opacity': 0.5,
      //   },
      // });
      // mapRef.current.addLayer({
      //   id: 'outline',
      //   type: 'line',
      //   source: 'maine',
      //   layout: {},
      //   paint: {
      //     'line-color': '#000',
      //     'line-width': 3,
      //   },
      // });
    });
    mapRef.current.loadImage('/drone.png', (error, image) => {
      if (error) throw error;
      if (!mapRef.current.hasImage('drone-icon')) {
        mapRef.current.addImage('drone-icon', image);
      }
    });
    if (!mapRef.current.hasImage('triangle-pointer-allowed')) {
      const size = 40;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      // Draw triangle pointing up
      ctx.fillStyle = '#24FF00';
      ctx.beginPath();
      ctx.moveTo(size / 2, 5); // Top point
      ctx.lineTo(size - 5, size - 5); // Bottom right
      ctx.lineTo(5, size - 5); // Bottom left
      ctx.closePath();
      ctx.fill();

      mapRef.current.addImage('triangle-pointer-allowed', {
        width: size,
        height: size,
        data: ctx.getImageData(0, 0, size, size).data,
      });
      console.log('✅ Triangle pointer created');
    }
    if (!mapRef.current.hasImage('triangle-pointer-not-allowed')) {
      const size = 40;
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');

      // Draw triangle pointing up
      ctx.fillStyle = '#FF0000';
      ctx.beginPath();
      ctx.moveTo(size / 2, 5); // Top point
      ctx.lineTo(size - 5, size - 5); // Bottom right
      ctx.lineTo(5, size - 5); // Bottom left
      ctx.closePath();
      ctx.fill();

      mapRef.current.addImage('triangle-pointer-not-allowed', {
        width: size,
        height: size,
        data: ctx.getImageData(0, 0, size, size).data,
      });
    }
    socket.on('message', (msg) => {
      const id = msg.features[0].properties.registration;
      const source = mapRef.current.getSource(id);

      if (source) {
        const isAllowedToFly = msg.features[0].properties.registration
          .split('-')[1]
          .startsWith('B');
        // Get the current data before removing
        const prevData = source._data;
        const prevGeometry = prevData.features[0].geometry;
        const newPoint = msg.features[0].geometry.coordinates;

        // Remove existing layers and source
        if (mapRef.current.getLayer('droneLine' + id)) {
          mapRef.current.removeLayer('droneLine' + id);
        }
        if (mapRef.current.getLayer('dronePoint' + id)) {
          mapRef.current.removeLayer('dronePoint' + id);
        }
        if (mapRef.current.getLayer('droneIcon' + id)) {
          mapRef.current.removeLayer('droneIcon' + id);
        }
        if (mapRef.current.getLayer('droneOrientation' + id)) {
          mapRef.current.removeLayer('droneOrientation' + id);
        }
        mapRef.current.removeSource(id);

        let lineCoordinates;

        if (prevGeometry.type === 'Point') {
          // Convert Point to LineString
          lineCoordinates = [prevGeometry.coordinates, newPoint];
        } else if (prevGeometry.type === 'LineString') {
          // Append to existing LineString
          lineCoordinates = [...prevGeometry.coordinates, newPoint];
        }

        // Create a FeatureCollection with both line and point
        const featureCollection = {
          type: 'FeatureCollection',
          features: [
            {
              type: 'Feature',
              geometry: {
                type: 'LineString',
                coordinates: lineCoordinates,
              },
              properties: msg.features[0].properties,
            },
            {
              type: 'Feature',
              geometry: {
                type: 'Point',
                coordinates: newPoint, // Last point in the line
              },
              properties: msg.features[0].properties,
            },
          ],
        };

        // Add updated source
        mapRef.current.addSource(id, {
          type: 'geojson',
          data: featureCollection,
        });

        // Add line layer
        mapRef.current.addLayer({
          id: 'droneLine' + id,
          type: 'line',
          source: id,
          filter: ['==', ['geometry-type'], 'LineString'],
          paint: {
            'line-color': isAllowedToFly ? '#24FF00' : '#FF0000',
            'line-width': 3,
          },
        });

        // Add point layer for the end position only
        mapRef.current.addLayer({
          id: 'dronePoint' + id,
          type: 'circle',
          source: id,
          filter: ['==', ['geometry-type'], 'Point'],
          paint: {
            'circle-radius': 17,
            'circle-color': isAllowedToFly ? '#24FF00' : '#FF0000',
          },
        });
        mapRef.current.addLayer({
          id: 'droneIcon' + id,
          type: 'symbol',
          source: id,
          filter: ['==', ['geometry-type'], 'Point'],
          layout: {
            'icon-image': 'drone-icon',
            'icon-size': 0.5,
            'icon-rotate': ['get', 'yaw'],
            'icon-rotation-alignment': 'map',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
          },
        });
        mapRef.current.addLayer({
          id: 'droneOrientation' + id,
          type: 'symbol',
          source: id,
          filter: ['==', ['geometry-type'], 'Point'],
          layout: {
            'icon-image': isAllowedToFly
              ? 'triangle-pointer-allowed'
              : 'triangle-pointer-not-allowed',
            'icon-size': 0.6,
            'icon-rotate': ['get', 'yaw'],
            'icon-rotation-alignment': 'map',
            'icon-allow-overlap': true,
            'icon-ignore-placement': true,
            'icon-offset': [0, -45],
          },
        });

        return;
      }

      // First point (no existing source)
      mapRef.current.addSource(id, {
        type: 'geojson',
        data: msg,
      });

      mapRef.current.addLayer({
        id: 'dronePoint' + id,
        type: 'circle',
        source: id,
        paint: {
          'circle-radius': 8,
          'circle-color': '#007cbf',
          'circle-stroke-width': 2,
          'circle-stroke-color': '#fff',
        },
      });
    });

    socket.on('disconnect', () => {
      console.log('disconnected');
    });

    return () => {
      socket.off('connect');
      socket.off('message');
      socket.off('disconnect');
      mapRef.current.remove();
    };
  }, []);

  const flyTo = (center, zoom) => {
    if (!mapRef.current) return;
    mapRef.current.flyTo({
      center,
      zoom,
      duration: 1500,
      essential: true,
    });
    const element = document.createElement('img');
    element.src = ViteLog;
    element.style.width = '30px';
    element.style.height = '30px';

    new mapboxgl.Marker({ color: 'red', element })
      .setLngLat(center)
      .addTo(mapRef.current);
  };

  const handleReset = () => {
    flyTo(INITIAL_CENTER, INITIAL_ZOOM);
    setHasMoved(false);
  };

  return (
    <>
      <div className='sidebar'>
        Longitude: {center[0].toFixed(4)} | Latitude: {center[1].toFixed(4)} |
        Zoom: {zoom.toFixed(2)}
      </div>
      <div className='controls'>
        {/* Fly-to buttons */}
        <button
          onClick={() =>
            flyTo(LOCATIONS.NewYork.center, LOCATIONS.NewYork.zoom)
          }
        >
          New York
        </button>
        <button
          onClick={() => flyTo(LOCATIONS.Paris.center, LOCATIONS.Paris.zoom)}
        >
          Paris
        </button>
        <button
          onClick={() => flyTo(LOCATIONS.Tokyo.center, LOCATIONS.Tokyo.zoom)}
        >
          Tokyo
        </button>
        <button
          onClick={() => flyTo(LOCATIONS.Dubai.center, LOCATIONS.Dubai.zoom)}
        >
          Dubai
        </button>
        <button
          onClick={() => flyTo(LOCATIONS.Amman.center, LOCATIONS.Amman.zoom)}
        >
          Amman
        </button>

        {/* Reset button (only shown if user moved) */}
        {hasMoved && (
          <button className='reset-button' onClick={handleReset}>
            Reset
          </button>
        )}
      </div>

      <div id='map-container' ref={mapContainerRef} />
    </>
  );
}

export default App;
