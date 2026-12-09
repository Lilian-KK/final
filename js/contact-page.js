/* ===== Contact page =====
   - Interactive store map (MapLibre GL JS + free OpenFreeMap tiles, no API key),
     recolored to the site palette with Manjari labels.
   - Highlights today's row in the hours list.
   The contact form itself is handled by form/contact.js (from the instructor). */

/* ---------- Map ---------- */
const STORE = {
  name: 'Boba Bubble',
  address: '1235 Broadway, New York, NY 10001',
  lngLat: [-73.98840, 40.74745], // MapLibre uses [longitude, latitude]
  directions: 'https://www.google.com/maps/dir/?api=1&destination=1235+Broadway,+New+York,+NY+10001'
};

const mapEl = document.querySelector('[data-map]');

/* ---------- Brand the map: site colors + Manjari labels ----------
   Starts from OpenFreeMap's free "Liberty" style and recolors it.
   Map labels need special font files ("glyphs"); Manjari versions of those
   live in fonts/map-glyphs/ (generated from the Manjari font, SIL OFL). */
const BASE_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const SITE_URL = location.href.replace(/[^/]*([?#].*)?$/, ''); // folder this page is in
const GLYPHS = `${SITE_URL}fonts/map-glyphs/{fontstack}/{range}.pbf`;

const MAP_COLORS = {
  land: '#f2e9eb',        // a lighter --color-page
  residential: '#ede1e3',
  green: '#f5d6c0',       // a lighter --color-card
  greenEdge: '#eeb387',   // --color-card
  water: '#d5a3a6',       // --color-main
  building: '#edcfc7',    // --color-header
  buildingEdge: '#e2b9b0',
  majorRoad: '#eeb387',   // --color-card
  minorRoad: '#ffffff',
  casing: '#e3bfc0',
  rail: '#d5a3a6',
  text: '#b13327',        // --color-red
  halo: '#fbf6f7'
};

// Hidden: busy point-of-interest and transit icons (off-palette blues) and
// pattern/raster layers. Keeps the store pin the focus.
const HIDDEN_LAYERS = [
  'natural_earth', 'road_area_pattern',
  'poi_r20', 'poi_r7', 'poi_r1', 'poi_transit'
];

function brandStyle(style) {
  style.glyphs = GLYPHS;

  style.layers = style.layers.filter(layer => !HIDDEN_LAYERS.includes(layer.id));

  for (const layer of style.layers) {
    const { id, type } = layer;
    const paint = (layer.paint ||= {});
    const layout = (layer.layout ||= {});

    if (type === 'background') {
      paint['background-color'] = MAP_COLORS.land;
    } else if (type === 'fill') {
      if (id === 'water') paint['fill-color'] = MAP_COLORS.water;
      else if (id === 'building') {
        paint['fill-color'] = MAP_COLORS.building;
        paint['fill-outline-color'] = MAP_COLORS.buildingEdge;
      } else if (id === 'landuse_residential') paint['fill-color'] = MAP_COLORS.residential;
      else if (/park|grass|wood|pitch|cemetery|wetland|sand|track/.test(id)) paint['fill-color'] = MAP_COLORS.green;
      else paint['fill-color'] = MAP_COLORS.residential;
    } else if (type === 'fill-extrusion') {
      // Close up, buildings are drawn in 3D; flatten them so there are no grey walls.
      paint['fill-extrusion-color'] = MAP_COLORS.building;
      paint['fill-extrusion-height'] = 0;
      paint['fill-extrusion-base'] = 0;
      paint['fill-extrusion-opacity'] = 1;
    } else if (type === 'line') {
      let color = MAP_COLORS.minorRoad;
      if (id.startsWith('waterway')) color = MAP_COLORS.water;
      else if (id === 'park_outline') color = MAP_COLORS.greenEdge;
      else if (id.startsWith('boundary')) color = MAP_COLORS.water;
      else if (/rail/.test(id)) color = MAP_COLORS.rail;
      else if (/casing/.test(id)) color = MAP_COLORS.casing;
      else if (/motorway|trunk_primary|secondary_tertiary/.test(id)) color = MAP_COLORS.majorRoad;
      paint['line-color'] = color;
    } else if (type === 'symbol' && layout['text-field']) {
      const font = JSON.stringify(layout['text-font'] || '');
      layout['text-font'] = [/Bold/.test(font) ? 'Manjari Bold' : 'Manjari Regular'];
      paint['text-color'] = MAP_COLORS.text;
      paint['text-halo-color'] = MAP_COLORS.halo;
      paint['text-halo-width'] = 1.5;
    }
  }
  return style;
}

if (mapEl && window.maplibregl) {
  const map = new maplibregl.Map({
    container: mapEl,
    style: { version: 8, sources: {}, layers: [] }, // replaced by the branded style below
    center: STORE.lngLat,
    zoom: 15.5,
    attributionControl: { compact: true },
    cooperativeGestures: true // scroll the page normally; ⌘/Ctrl + scroll (or two fingers) to zoom the map
  });

  map.setStyle(BASE_STYLE, { transformStyle: (previous, next) => brandStyle(next) });

  map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
  map.addControl(new maplibregl.FullscreenControl(), 'top-right');

  // Store label: always opens above the pin (tap the pin to open it).
  const popup = new maplibregl.Popup({ offset: 34, anchor: 'bottom', closeButton: false })
    .setHTML(`
      <p class="map-popup-name">${STORE.name}</p>
      <p class="map-popup-address">${STORE.address}</p>
      <a class="map-popup-link" href="${STORE.directions}" target="_blank" rel="noopener">Get directions</a>
    `);

  new maplibregl.Marker({ color: '#b13327' })
    .setLngLat(STORE.lngLat)
    .setPopup(popup)
    .addTo(map);

  // When the label opens, slide the pin toward the bottom so the label fits above it.
  popup.on('open', () => {
    map.easeTo({ center: STORE.lngLat, offset: [0, mapEl.clientHeight / 2 - 36], duration: 400 });
  });
  popup.on('close', () => {
    map.easeTo({ center: STORE.lngLat, offset: [0, 0], duration: 400 });
  });

  map.on('load', () => mapEl.classList.add('is-loaded'));

  // MapLibre opens the credit line once the map has drawn; collapse it into its ⓘ button
  // (click ⓘ to read the credits).
  const collapseCredits = () => {
    const credits = mapEl.querySelector('.maplibregl-ctrl-attrib');
    if (!credits?.classList.contains('maplibregl-compact')) return; // not ready yet
    credits.classList.remove('maplibregl-compact-show');
    map.off('idle', collapseCredits);
  };
  map.on('idle', collapseCredits);
}

/* ---------- Hours: mark today ---------- */
const today = document.querySelector(`[data-hours] [data-day="${new Date().getDay()}"]`);
if (today) {
  today.classList.add('is-today');
  today.querySelector('dt').insertAdjacentHTML('beforeend', ' <span class="today-tag">(today)</span>');
}
