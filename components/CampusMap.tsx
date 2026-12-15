
"use client";

import { useEffect, useMemo } from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polyline,
  CircleMarker,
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

type SafeRoute = {
  id: string;
  riskLevel: "low" | "moderate" | "high";
  recommended: boolean;
  geometry: LatLng[];
  hazards: {
    reportId: string;
  }[];
};

type Props = {
  reports: DatabaseReport[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  height: number | string;
  picker?: Picker;

  // Safe Route props
  safeRoutes?: SafeRoute[];
  selectedRouteId?: string | null;
  startPoint?: LatLng | null;
  destinationPoint?: LatLng | null;
};

const DEFAULT_CENTER: LatLng = [18.5204, 73.8567];

const REPORT_ICONS: Record<DatabaseReport["status"], L.DivIcon> = {
  open: L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;background:#dc4545;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  }),

  in_progress: L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;background:#e09b35;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  }),

  resolved: L.divIcon({
    className: "",
    html: `<div style="width:18px;height:18px;background:#6d747c;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  }),
};

const SELECTED_ICON = L.divIcon({
  className: "",
  html: `
    <div style="
      width:28px;
      height:28px;
      background:#2563eb;
      border:4px solid white;
      border-radius:50%;
      box-shadow:0 0 0 5px rgba(37,99,235,.3), 0 3px 10px rgba(0,0,0,.4);
    "></div>
  `,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

const PICKER_ICON = L.divIcon({
  className: "",
  html: `<div style="width:20px;height:20px;background:#2563eb;border:3px solid white;border-radius:50%;box-shadow:0 2px 6px rgba(0,0,0,.35)"></div>`,
  iconSize: [26, 26],
  iconAnchor: [13, 13],
});

const START_ICON = L.divIcon({
  className: "",
  html: `<div style="width:24px;height:24px;background:#16a34a;border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;font-size:12px">S</div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

const DESTINATION_ICON = L.divIcon({
  className: "",
  html: `<div style="width:24px;height:24px;background:#2563eb;border:3px solid white;border-radius:50%;box-shadow:0 2px 8px rgba(0,0,0,.4);display:flex;align-items:center;justify-content:center;color:white;font-weight:bold;font-size:12px">D</div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

function getRouteColor(riskLevel: SafeRoute["riskLevel"]) {
  switch (riskLevel) {
    case "low":
      return "#16a34a";
    case "moderate":
      return "#e09b35";
    case "high":
      return "#dc4545";
  }
}

function MapUpdater({
  reports,
  selectedId,
  selectedRoute,
}: {
  reports: DatabaseReport[];
  selectedId?: string | null;
  selectedRoute?: SafeRoute;
}) {
  const map = useMap();

  const coordinates = useMemo(
    () => reports.map((report) => [report.lat, report.lng] as LatLng),
    [reports]
  );

  const coordinateKey = coordinates
    .map(([lat, lng]) => `${lat},${lng}`)
    .join("|");

  const routeKey = selectedRoute?.geometry
    .map(([lat, lng]) => `${lat},${lng}`)
    .join("|") ?? "";

  useEffect(() => {
    let frameId = 0;

    frameId = requestAnimationFrame(() => {
      const container = map.getContainer();

      if (!container.isConnected) return;

      try {
        map.invalidateSize({ pan: false });

        // Prioritise the selected route.
        if (selectedRoute?.geometry.length) {
          const bounds = L.latLngBounds(selectedRoute.geometry);

          if (bounds.isValid()) {
            map.fitBounds(bounds, {
              padding: [55, 55],
              maxZoom: 17,
              animate: false,
            });
          }

          return;
        }

        // Prioritise the selected report.
        if (selectedId) {
          const selectedReport = reports.find(
            (report) => report.id === selectedId
          );

          if (selectedReport) {
            map.setView(
              [selectedReport.lat, selectedReport.lng],
              18,
              { animate: false }
            );
            return;
          }
        }

        if (coordinates.length === 0) return;

        const bounds = L.latLngBounds(coordinates);

        if (!bounds.isValid()) return;

        if (coordinates.length === 1) {
          map.setView(coordinates[0], 16, { animate: false });
        } else {
          map.fitBounds(bounds, {
            padding: [40, 40],
            maxZoom: 16,
            animate: false,
          });
        }
      } catch (error) {
        console.warn("Could not update map bounds:", error);
      }
    });

    return () => cancelAnimationFrame(frameId);
  }, [
    coordinateKey,
    routeKey,
    selectedId,
    selectedRoute,
    map,
    reports,
  ]);

  return null;
}

function PickerEvents({ picker }: { picker: Picker }) {
  useMapEvents({
    click(event) {
      picker.onChange([event.latlng.lat, event.latlng.lng]);
    },
  });

  return null;
}

export default function CampusMap({
  reports,
  selectedId,
  onSelect,
  height,
  picker,
  safeRoutes = [],
  selectedRouteId,
  startPoint,
  destinationPoint,
}: Props) {
  const selectedRoute = safeRoutes.find(
    (route) => route.id === selectedRouteId
  );

  const center = useMemo<LatLng>(
    () =>
      startPoint ??
      picker?.value ??
      (reports.length > 0
        ? [reports[0].lat, reports[0].lng]
        : DEFAULT_CENTER),
    [
      startPoint?.[0],
      startPoint?.[1],
      picker?.value?.[0],
      picker?.value?.[1],
      reports[0]?.lat,
      reports[0]?.lng,
    ]
  );

  const hazardReports = useMemo(() => {
    if (!selectedRoute) return [];

    const hazardIds = new Set(
      selectedRoute.hazards.map((hazard) => hazard.reportId)
    );

    return reports.filter((report) => hazardIds.has(report.id));
  }, [reports, selectedRoute]);

  return (
    <MapContainer
      center={center}
      zoom={15}
      style={{
        height,
        width: "100%",
      }}
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />

      <MapUpdater
        reports={reports}
        selectedId={selectedId}
        selectedRoute={selectedRoute}
      />

      {picker && <PickerEvents picker={picker} />}

      {/* Alternative routes */}
      {safeRoutes
        .filter((route) => route.id !== selectedRouteId)
        .map((route) => (
          <Polyline
            key={route.id}
            positions={route.geometry}
            pathOptions={{
              color: getRouteColor(route.riskLevel),
              weight: 5,
              opacity: 0.55,
              lineCap: "round",
              lineJoin: "round",
            }}
          >
            <Popup>
              <strong>
                {route.riskLevel.toUpperCase()} RISK ROUTE
              </strong>
              <p>
                {route.recommended ? "Recommended route" : "Alternative route"}
              </p>
            </Popup>
          </Polyline>
        ))}

      {/* Selected route */}
      {selectedRoute && (
        <Polyline
          positions={selectedRoute.geometry}
          pathOptions={{
            color: getRouteColor(selectedRoute.riskLevel),
            weight: 8,
            opacity: 0.95,
            lineCap: "round",
            lineJoin: "round",
          }}
        >
          <Popup>
            <strong>Selected route</strong>
            <p>{selectedRoute.riskLevel.toUpperCase()} RISK</p>
          </Popup>
        </Polyline>
      )}

      {/* Hazard markers on selected route */}
      {hazardReports.map((report) => (
        <CircleMarker
          key={`hazard-${report.id}`}
          center={[report.lat, report.lng]}
          radius={9}
          pathOptions={{
            color: "#991b1b",
            fillColor: "#ef4444",
            fillOpacity: 0.9,
            weight: 2,
          }}
        >
          <Popup>
            <strong>
              {CATEGORIES[report.category]?.label ?? report.category}
            </strong>
            <p>Impact: {report.impact}</p>
            <p>Status: {report.status.replace("_", " ")}</p>
            {report.description && <p>{report.description}</p>}
          </Popup>
        </CircleMarker>
      ))}

      {/* Start marker */}
      {startPoint && (
        <Marker position={startPoint} icon={START_ICON}>
          <Popup>Starting point</Popup>
        </Marker>
      )}

      {/* Destination marker */}
      {destinationPoint && (
        <Marker position={destinationPoint} icon={DESTINATION_ICON}>
          <Popup>Destination</Popup>
        </Marker>
      )}

      {/* Existing report picker */}
      {picker?.value && (
        <Marker
          position={picker.value}
          icon={PICKER_ICON}
          keyboard={false}
        >
          <Popup>Selected location</Popup>
        </Marker>
      )}

      {/* Existing report markers */}
      {reports.map((report) => {
        const isSelected = selectedId === report.id;

        return (
          <Marker
            key={report.id}
            position={[report.lat, report.lng]}
            icon={isSelected ? SELECTED_ICON : REPORT_ICONS[report.status]}
            eventHandlers={{
              click: () => onSelect?.(report.id),
            }}
          >
            <Popup>
              <strong>
                {CATEGORIES[report.category]?.label ?? report.category}
              </strong>

              <p>Status: {report.status.replace("_", " ")}</p>

              {report.description && <p>{report.description}</p>}

              {isSelected && (
                <strong style={{ color: "#2563eb" }}>
                  Selected report
                </strong>
              )}
            </Popup>
          </Marker>
        );
      })}
    </MapContainer>
  );
}
