"use client";

import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const INDIA = [22.5, 80];
// drawn here: Leaflet's own pin pictures do not survive the bundler
const PIN = L.divIcon({
  className: "",
  iconSize: [26, 36],
  iconAnchor: [13, 35],
  html: '<svg width="26" height="36" viewBox="0 0 26 36"><path d="M13 35C13 35 25 21 25 13A12 12 0 1 0 1 13C1 21 13 35 13 35Z" fill="#c0392b" stroke="#fff" stroke-width="1.5"/><circle cx="13" cy="13" r="4.5" fill="#fff"/></svg>',
});

const ESRI = "https://server.arcgisonline.com/ArcGIS/rest/services";
// photos stop at 18 in many rural places; closer than that the same photo is enlarged
const esri = (name, options) => L.tileLayer(`${ESRI}/${name}/MapServer/tile/{z}/{y}/{x}`, { maxZoom: 20, maxNativeZoom: 18, ...options });

/** Satellite photo with road and place names (opens first), and the plain street map. */
const views = () => ({
  Satellite: L.layerGroup([
    esri("World_Imagery", { attribution: "Imagery &copy; Esri, Maxar, Earthstar Geographics" }),
    esri("Reference/World_Transportation"),
    esri("Reference/World_Boundaries_and_Places"),
  ]),
  Map: L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 20,
    maxNativeZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>',
  }),
});

/** Map to choose a site: click it or drag the pin. The circle is the attendance boundary. */
export default function SitePointMap({ lat, lng, radius, onPick }) {
  const box = useRef(null);
  const map = useRef(null);
  const pin = useRef(null);
  const ring = useRef(null);
  const pick = useRef(onPick);
  const picked = useRef(false);      // the point came from this map: do not move the view under the mouse
  useEffect(() => { pick.current = onPick; }, [onPick]);

  useEffect(() => {
    const m = L.map(box.current).setView(INDIA, 4);
    const layers = views();
    layers.Satellite.addTo(m);
    L.control.layers(layers, null, { collapsed: false }).addTo(m);
    L.control.scale({ imperial: false }).addTo(m);
    m.attributionControl.setPrefix(false);
    m.on("click", (e) => { const p = e.latlng.wrap(); picked.current = true; pick.current(p.lat, p.lng); });
    map.current = m;
    return () => { m.remove(); map.current = pin.current = ring.current = null; };
  }, []);

  useEffect(() => {
    const m = map.current;
    if (!m) return;
    if (lat == null || lng == null) {
      pin.current?.remove(); ring.current?.remove();
      pin.current = ring.current = null;
      return;
    }
    const at = [lat, lng];
    if (!pin.current) {
      pin.current = L.marker(at, { draggable: true, icon: PIN, title: "Drag to the exact spot" }).addTo(m);
      pin.current.on("dragend", (e) => { const p = e.target.getLatLng().wrap(); picked.current = true; pick.current(p.lat, p.lng); });
      ring.current = L.circle(at, { radius: 0, color: "#ffd21f", weight: 3, fillOpacity: 0.12, interactive: false }).addTo(m);
    }
    pin.current.setLatLng(at);
    ring.current.setLatLng(at);
    if (!picked.current) m.setView(at, 17);
    picked.current = false;
  }, [lat, lng]);

  useEffect(() => { ring.current?.setRadius(Math.min(Math.max(Number(radius) || 0, 0), 5000)); }, [radius, lat, lng]);

  return <div ref={box} className="relative z-0 h-[380px] w-full border border-[#b5b5b5]" />;
}
