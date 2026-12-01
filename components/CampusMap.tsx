"use client";

import { useEffect } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  useMap,
  useMapEvents,
} from "react-leaflet";
import L from "leaflet";
import type { DatabaseReport } from "@/lib/types/report";
import type { LatLng } from "@/lib/types";
import { CATEGORIES } from "@/lib/categories";
import "leaflet/dist/leaflet.css";

type Picker = {
  value: LatLng | null;
  onChange: (point: LatLng) => void;
};

type Props = {
  reports: DatabaseReport[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  height: number | string;
  picker?: Picker;
};

function MapUpdater({ reports }: { reports: DatabaseReport[] }) {
  const map = useMap();

  useEffect(() => {
    if (!reports.length) return;

    const bounds = L.latLngBounds(
      reports.map((r) => [r.lat, r.lng])
    );

    map.fitBounds(bounds, { padding: [40, 40], maxZoom: 16 });
  }, [reports, map]);

  return null;
}

function PickerEvents({ picker }: { picker: Picker }) {
  useMapEvents({
    click(e) {
      picker.onChange([e.latlng.lat, e.latlng.lng]);
    },
  });

  return null;
}

function createReportIcon(status: DatabaseReport["status"]) {
  const color =
    status === "resolved"
      ? "#6d747c"
      : status === "in_progress"
        ? "#e09b35"
        : "#dc4545";

  return L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;background:${color};border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

const pickerIcon = L.divIcon({
  className: "",
  html: `<div style="width:20px;height:20px;background:#2563eb;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

export default function CampusMap({
  reports,
  selectedId,
  onSelect,
  height,
  picker,
}: Props) {
  const defaultCenter: LatLng = [18.5204, 73.8567];

  const center: LatLng =
    picker?.value ??
    (reports.length
      ? [reports[0].lat, reports[0].lng]
      : defaultCenter);

  return (
    <MapContainer
      center={center}
      zoom={15}
      style={{ height, width: "100%" }}
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <MapUpdater reports={reports} />

      {picker && <PickerEvents picker={picker} />}

      {picker?.value && (
        <Marker position={picker.value} icon={pickerIcon}>
          <Popup>Selected report location</Popup>
        </Marker>
      )}

      {reports.map((report) => (
        <Marker
          key={report.id}
          position={[report.lat, report.lng]}
          icon={createReportIcon(report.status)}
          eventHandlers={{
            click: () => onSelect?.(report.id),
          }}
        >
          <Popup>
            <strong>
              {CATEGORIES[report.category]?.label ?? report.category}
            </strong>
            <br />
            Status: {report.status.replace("_", " ")}
            {report.description && <p>{report.description}</p>}
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}