
import { readFile } from "node:fs/promises";
import path from "node:path";

type Coordinate = { lat: number; lng: number };
type LatLng = [number, number];

type RoadFeature = {
  type: "Feature";
  properties?: {
    oneway?: string;
    [key: string]: unknown;
  };
  geometry: {
    type: "LineString";
    coordinates: [number, number][];
  };
};

type RoadCollection = {
  type: "FeatureCollection";
  features: RoadFeature[];
};

type GraphEdge = {
  to: string;
  distance: number;
};

type Graph = Map<string, GraphEdge[]>;

const SNAP_LIMIT_METERS = 50;

let cachedGraph: Graph | null = null;

function nodeKey(point: LatLng): string {
  return `${point[0].toFixed(6)},${point[1].toFixed(6)}`;
}

function distanceMeters(a: LatLng, b: LatLng): number {
  const R = 6371000;
  const rad = (value: number) => (value * Math.PI) / 180;

  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);

  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(a[0])) *
      Math.cos(rad(b[0])) *
      Math.sin(dLng / 2) ** 2;

  return 2 * R * Math.asin(Math.sqrt(h));
}

function addEdge(
  graph: Graph,
  from: string,
  to: string,
  distance: number
) {
  if (!graph.has(from)) graph.set(from, []);
  graph.get(from)!.push({ to, distance });
}

function buildCampusGraph(collection: RoadCollection): Graph {
  const graph: Graph = new Map();

  for (const feature of collection.features) {
    const coordinates = feature.geometry.coordinates;
    const oneway = feature.properties?.oneway;

    for (let i = 0; i < coordinates.length - 1; i++) {
      const [lng1, lat1] = coordinates[i];
      const [lng2, lat2] = coordinates[i + 1];

      const from = nodeKey([lat1, lng1]);
      const to = nodeKey([lat2, lng2]);

      const distance = distanceMeters(
        [lat1, lng1],
        [lat2, lng2]
      );

      if (distance === 0) continue;

      if (oneway === "-1") {
        addEdge(graph, to, from, distance);
      } else if (
        oneway === "yes" ||
        oneway === "1" ||
        oneway === "true"
      ) {
        addEdge(graph, from, to, distance);
      } else {
        addEdge(graph, from, to, distance);
        addEdge(graph, to, from, distance);
      }
    }
  }

  return graph;
}

export async function loadCampusRoadGraph(): Promise<Graph> {
  if (cachedGraph) return cachedGraph;

  const filePath = path.join(
    process.cwd(),
    "data",
    "campus-roads.geojson"
  );

  const file = await readFile(filePath, "utf8");
  const collection = JSON.parse(file) as RoadCollection;

  if (
    collection.type !== "FeatureCollection" ||
    !Array.isArray(collection.features) ||
    collection.features.length === 0
  ) {
    throw new Error("Campus road network data is invalid or empty.");
  }

  cachedGraph = buildCampusGraph(collection);

  return cachedGraph;
}

function findNearestNode(
  graph: Graph,
  point: Coordinate
): { key: string; distance: number } | null {
  let nearest: { key: string; distance: number } | null = null;

  for (const key of graph.keys()) {
    const [lat, lng] = key.split(",").map(Number);

    const distance = distanceMeters(
      [point.lat, point.lng],
      [lat, lng]
    );

    if (!nearest || distance < nearest.distance) {
      nearest = { key, distance };
    }
  }

  if (!nearest || nearest.distance > SNAP_LIMIT_METERS) {
    return null;
  }

  return nearest;
}

export function findCampusRoute(
  graph: Graph,
  start: Coordinate,
  destination: Coordinate
): {
  geometry: LatLng[];
  distanceMeters: number;
} | null {
  const source = findNearestNode(graph, start);
  const target = findNearestNode(graph, destination);

  if (!source || !target) return null;

  const distances = new Map<string, number>();
  const previous = new Map<string, string>();
  const unvisited = new Set(graph.keys());

  for (const node of graph.keys()) {
    distances.set(node, Infinity);
  }

  distances.set(source.key, 0);

  while (unvisited.size > 0) {
    let current: string | null = null;
    let smallestDistance = Infinity;

    for (const node of unvisited) {
      const distance = distances.get(node)!;

      if (distance < smallestDistance) {
        smallestDistance = distance;
        current = node;
      }
    }

    if (!current || smallestDistance === Infinity) break;
    if (current === target.key) break;

    unvisited.delete(current);

    for (const edge of graph.get(current) ?? []) {
      if (!unvisited.has(edge.to)) continue;

      const alternative = smallestDistance + edge.distance;

      if (alternative < distances.get(edge.to)!) {
        distances.set(edge.to, alternative);
        previous.set(edge.to, current);
      }
    }
  }

  if (
    source.key !== target.key &&
    !previous.has(target.key)
  ) {
    return null;
  }

  const path: string[] = [];
  let current: string | undefined = target.key;

  while (current) {
    path.unshift(current);

    if (current === source.key) break;

    current = previous.get(current);
  }

  if (path[0] !== source.key) return null;

  const graphGeometry = path.map((key) => {
    const [lat, lng] = key.split(",").map(Number);
    return [lat, lng] as LatLng;
  });

  const geometry: LatLng[] = [
    [start.lat, start.lng],
    ...graphGeometry,
    [destination.lat, destination.lng],
  ];

  return {
    geometry,
    distanceMeters:
      distances.get(target.key)! +
      source.distance +
      target.distance,
  };
}

export function canSnapToCampusRoad(
  graph: Graph,
  point: Coordinate
): boolean {
  return findNearestNode(graph, point) !== null;
}
