
import { getReports } from "@/lib/server/repositories/report-repository";
import {
  loadCampusRoadGraph,
  findCampusRoute,
  canSnapToCampusRoad,
} from "@/lib/server/services/campus-road-graph";

type Coordinate = {
  lat: number;
  lng: number;
};

type LatLng = [number, number];

type RoadReport = {
  id: string;
  category: string;
  description: string | null;
  lat: number;
  lng: number;
  impact: "minor" | "moderate" | "severe";
  status: "open" | "in_progress" | "resolved";
};

type OSRMRoute = {
  distance: number;
  duration: number;
  geometry: {
    coordinates: [number, number][];
  };
};

const HAZARD_RADIUS_METERS = 35;

const IMPACT_WEIGHT = {
  minor: 1,
  moderate: 2,
  severe: 3,
} as const;

const STATUS_WEIGHT = {
  open: 1,
  in_progress: 0.7,
} as const;

function toRadians(value: number) {
  return (value * Math.PI) / 180;
}

function pointToSegmentDistance(
  point: Coordinate,
  start: LatLng,
  end: LatLng
): number {
  const referenceLat = toRadians(point.lat);

  const metersPerDegreeLat = 111320;
  const metersPerDegreeLng =
    111320 * Math.cos(referenceLat);

  const px = point.lng * metersPerDegreeLng;
  const py = point.lat * metersPerDegreeLat;

  const ax = start[1] * metersPerDegreeLng;
  const ay = start[0] * metersPerDegreeLat;

  const bx = end[1] * metersPerDegreeLng;
  const by = end[0] * metersPerDegreeLat;

  const dx = bx - ax;
  const dy = by - ay;

  const lengthSquared = dx * dx + dy * dy;

  if (lengthSquared === 0) {
    return Math.hypot(px - ax, py - ay);
  }

  const t = Math.max(
    0,
    Math.min(
      1,
      ((px - ax) * dx + (py - ay) * dy) /
        lengthSquared
    )
  );

  const closestX = ax + t * dx;
  const closestY = ay + t * dy;

  return Math.hypot(px - closestX, py - closestY);
}

function distanceFromRoute(
  report: RoadReport,
  geometry: LatLng[]
): number {
  let minimumDistance = Infinity;

  for (let i = 0; i < geometry.length - 1; i++) {
    const distance = pointToSegmentDistance(
      { lat: report.lat, lng: report.lng },
      geometry[i],
      geometry[i + 1]
    );

    minimumDistance = Math.min(
      minimumDistance,
      distance
    );

    if (minimumDistance === 0) break;
  }

  return minimumDistance;
}

function scoreRoute(
  route: OSRMRoute,
  reports: RoadReport[]
) {
  const geometry: LatLng[] =
    route.geometry.coordinates.map(([lng, lat]) => [
      lat,
      lng,
    ]);

  const hazards = reports
    .filter(
      (report) =>
        report.status === "open" ||
        report.status === "in_progress"
    )
    .map((report) => {
      const distance = distanceFromRoute(
        report,
        geometry
      );

      return {
        reportId: report.id,
        category: report.category,
        description: report.description,
        impact: report.impact,
        status: report.status,
        distanceFromRoute: Math.round(distance),
        weight:
          IMPACT_WEIGHT[report.impact] *
          STATUS_WEIGHT[report.status as "open" | "in_progress"],
        contribution:
          distance <= HAZARD_RADIUS_METERS
            ? IMPACT_WEIGHT[report.impact] *
              STATUS_WEIGHT[report.status as "open" | "in_progress"] *
              (1 - distance / HAZARD_RADIUS_METERS)
            : 0,
      };
    })
    .filter(
      (hazard) =>
        hazard.distanceFromRoute <= HAZARD_RADIUS_METERS
    )
    .sort(
      (a, b) =>
        a.distanceFromRoute - b.distanceFromRoute
    );

  const totalHazardWeight = hazards.reduce(
    (sum, hazard) => sum + hazard.contribution,
    0
  );

  const distanceKm = route.distance / 1000;

  // Risk is weighted by hazard severity and route length.
  const riskScore = Math.min(
    100,
    Math.round(
      (totalHazardWeight / Math.max(distanceKm, 0.5)) * 8
    )
  );

  return {
    distanceMeters: Math.round(route.distance),
    durationSeconds: Math.round(route.duration),
    riskScore,
    safetyScore: 100 - riskScore,
    riskLevel:
      riskScore < 15
        ? "low"
        : riskScore < 40
          ? "moderate"
          : "high",
    hazards,
    geometry,
  };
}


export async function calculateSafeRoutes(
  start: Coordinate,
  destination: Coordinate
) {
  const reports = await getReports();

  const activeReports = (reports ?? []).filter(
    (report): report is typeof report & RoadReport =>
      report.status === "open" || report.status === "in_progress"
  );

  // Try the campus graph first.
  const campusGraph = await loadCampusRoadGraph();

  const startOnCampus = canSnapToCampusRoad(campusGraph, start);
  const destinationOnCampus = canSnapToCampusRoad(
    campusGraph,
    destination
  );

  if (startOnCampus && destinationOnCampus) {
    const campusRoute = findCampusRoute(
      campusGraph,
      start,
      destination
    );

    if (!campusRoute) {
      throw new Error(
        "No valid campus route connects these locations. Check road direction restrictions."
      );
    }

    const scored = scoreRoute(
      {
        distance: campusRoute.distanceMeters,
        // Approximate campus travel time at 4 m/s.
        duration: campusRoute.distanceMeters / 4,
        geometry: {
          coordinates: campusRoute.geometry.map(
            ([lat, lng]) => [lng, lat] as [number, number]
          ),
        },
      },
      activeReports
    );

    const routes = [
      {
        id: "campus-route-1",
        ...scored,
        recommended: true,
      },
    ];

    return {
      routes,
      recommendedRouteId: routes[0].id,
      reportsConsidered: activeReports.length,
    };
  }

  // Outside-campus journeys continue using OSRM.
  const osrmResponse = await fetch(
    `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${destination.lng},${destination.lat}?alternatives=true&overview=full&geometries=geojson&steps=false`,
    {
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    }
  );

  if (!osrmResponse.ok) {
    throw new Error("The routing service is currently unavailable.");
  }

  const osrmData = await osrmResponse.json();

  if (
    osrmData.code !== "Ok" ||
    !Array.isArray(osrmData.routes) ||
    osrmData.routes.length === 0
  ) {
    throw new Error(
      "No driving route could be found between these locations."
    );
  }

  const routes = (osrmData.routes as OSRMRoute[])
    .map((route, index) => ({
      id: `route-${index + 1}`,
      ...scoreRoute(route, activeReports),
    }))
    .sort(
      (a, b) =>
        a.riskScore - b.riskScore ||
        a.distanceMeters - b.distanceMeters
    )
    .map((route, index) => ({
      ...route,
      recommended: index === 0,
    }));

  return {
    routes,
    recommendedRouteId: routes[0].id,
    reportsConsidered: activeReports.length,
  };
}

