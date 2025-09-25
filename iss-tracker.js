// iss-tracker.js
const API = 'https://api.wheretheiss.at/v1/satellites/25544';
const UPDATE_MS = 1000;

const latEl = document.getElementById('lat');
const lonEl = document.getElementById('lon');
const altEl = document.getElementById('alt');
const velEl = document.getElementById('vel');
const timeEl = document.getElementById('time');
const infoEl = document.getElementById('info');
const distanceBox = document.getElementById("distanceBox");
const distanceEl = document.getElementById("distance");

const map = L.map('map', { worldCopyJump: true }).setView([0,0], 2);
L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
  maxZoom: 19,
  attribution: '&copy; OpenStreetMap contributors'
}).addTo(map);

const issIcon = L.divIcon({
  className: 'iss-marker',
  html: '<div style="width:24px;height:24px;border-radius:50%;background:linear-gradient(45deg,#fff,#2dd4bf);box-shadow:0 2px 8px rgba(45,212,191,0.6);border:2px solid rgba(255,255,255,0.9)"></div>',
  iconSize: [24,24],
  iconAnchor: [12,12]
});
let marker = L.marker([0,0], {icon: issIcon}).addTo(map);
let path = L.polyline([], { color: '#2dd4bf', weight: 2, opacity: 0.8 }).addTo(map);

let lastISSPos = null;
let sharedMarker = null;
let sharedLine = null;

function haversine(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const toRad = deg => deg * Math.PI/180;
  const dLat = toRad(lat2-lat1);
  const dLon = toRad(lon2-lon1);
  const a = Math.sin(dLat/2)**2 +
            Math.cos(toRad(lat1))*Math.cos(toRad(lat2)) *
            Math.sin(dLon/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

async function fetchISS(){
  try{
    const res = await fetch(API);
    if(!res.ok) throw new Error('API error '+res.status);
    const data = await res.json();

    const lat = Number(data.latitude);
    const lon = Number(data.longitude);
    const alt_km = data.altitude ? Number(data.altitude) : null;
    const vel_kmh = data.velocity ? Number(data.velocity) : null;
    const ts = data.timestamp ? new Date(data.timestamp*1000) : new Date();

    latEl.textContent = lat.toFixed(6);
    lonEl.textContent = lon.toFixed(6);
    altEl.textContent = alt_km ? alt_km.toFixed(2) : '—';
    velEl.textContent = vel_kmh ? Math.round(vel_kmh) : '—';
    timeEl.textContent = ts.toUTCString();
    infoEl.textContent = `Last update: ${ts.toUTCString()}`;

    marker.setLatLng([lat, lon]);
    path.addLatLng([lat, lon]);
    lastISSPos = { lat, lon, ts };

    if (sharedMarker) {
      const sharedLatLng = sharedMarker.getLatLng();

      if (sharedLine) {
        sharedLine.setLatLngs([sharedLatLng, [lat, lon]]);
      } else {
        sharedLine = L.polyline([sharedLatLng, [lat, lon]], {
          color: '#fbbf24',
          dashArray: '6,6',
          weight: 2,
          opacity: 0.9
        }).addTo(map);
      }

      const d = haversine(sharedLatLng.lat, sharedLatLng.lng, lat, lon);
      distanceEl.textContent = d.toFixed(1);
      distanceBox.style.display = "block";
    }

    if(map.getZoom() < 5){
      map.setView([lat, lon], map.getZoom());
    }
  }catch(err){
    console.error('ISS fetch error:', err);
    infoEl.textContent = 'Error fetching ISS position — see console';
  }
}

function getQueryParams() {
  const params = new URLSearchParams(window.location.search);
  return {
    lat: parseFloat(params.get("lat")),
    lon: parseFloat(params.get("lon")),
    zoom: parseInt(params.get("zoom")),
    time: params.get("time")
  };
}

const params = getQueryParams();
if (!isNaN(params.lat) && !isNaN(params.lon)) {
  map.setView([params.lat, params.lon], params.zoom || 4);

  sharedMarker = L.marker([params.lat, params.lon], {
    icon: L.divIcon({
      className: 'shared-marker',
      html: '<div style="width:20px;height:20px;border-radius:50%;background:#f43f5e;box-shadow:0 2px 8px rgba(244,63,94,0.6);border:2px solid white"></div>',
      iconSize: [20,20],
      iconAnchor: [10,10]
    })
  }).addTo(map);

  const sharedTime = params.time ? new Date(params.time).toUTCString() : "Unknown time";
  sharedMarker.bindPopup(`ISS was here<br>${sharedTime}`).openPopup();

  if (params.time) {
    infoEl.textContent = `Shared ISS position at ${new Date(params.time).toUTCString()}`;
  }
}

document.getElementById("shareBtn").addEventListener("click", () => {
  if (!lastISSPos) {
    alert("ISS position not yet loaded!");
    return;
  }
  const zoom = map.getZoom();
  const shareURL = `${window.location.origin}${window.location.pathname}?lat=${lastISSPos.lat.toFixed(5)}&lon=${lastISSPos.lon.toFixed(5)}&zoom=${zoom}&time=${encodeURIComponent(lastISSPos.ts.toISOString())}`;

  navigator.clipboard.writeText(shareURL)
    .then(() => alert(`ISS position copied!\n${shareURL}`))
    .catch(err => {
      console.error("Clipboard error:", err);
      alert("Could not copy link.");
    });
});

fetchISS();
const intervalId = setInterval(fetchISS, UPDATE_MS);
window.addEventListener('beforeunload', () => clearInterval(intervalId));
