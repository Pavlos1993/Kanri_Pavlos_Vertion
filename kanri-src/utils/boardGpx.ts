import type { BoardPlace, BoardRoute, BoardRouteStop } from "@/types/kanban-types";
import { maxRouteStops, routeGeometry } from "@/utils/boardRoutes";
import { generateUniqueID } from "@/utils/idGenerator";

export const maxGpxBytes = 8_000_000;
const maxTracks = 24;
const maxPoints = 30_000;
const maxPins = 2_000;

function children(element: Element, name: string) {
  return [...element.children].filter((child) => child.localName === name);
}

function nameFor(element: Element, fallback: string) {
  return children(element, "name")[0]?.textContent?.trim().slice(0, 120) || fallback;
}

function readPoint(element: Element): [number, number] {
  const latitude = element.getAttribute("lat");
  const longitude = element.getAttribute("lon");
  const lat = Number(latitude), lng = Number(longitude);
  if (!latitude?.trim() || !longitude?.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) ||
      Math.abs(lat) > 85 || Math.abs(lng) > 180) throw new Error("The GPX contains a point outside the supported map coordinates.");
  return [lng, lat];
}

function routeStop([lng, lat]: [number, number], name: string): BoardRouteStop {
  return { id: generateUniqueID(), name, lat, lng };
}

export function importBoardGpx(xml: string): { places: BoardPlace[]; routes: BoardRoute[] } {
  if (xml.length > maxGpxBytes || /<!\s*(DOCTYPE|ENTITY)/i.test(xml)) throw new Error("Choose a GPX file under 8 MB without external entities.");
  const document = new DOMParser().parseFromString(xml, "application/xml");
  const root = document.documentElement;
  if (root.localName !== "gpx" || document.getElementsByTagNameNS("*", "parsererror").length) {
    throw new Error("This file is not valid GPX.");
  }

  const waypoints = children(root, "wpt");
  if (waypoints.length > maxPins) throw new Error("This file contains over 2,000 waypoints. Split it before importing.");
  const places = waypoints.map((point, index) => routeStop(readPoint(point), nameFor(point, `Waypoint ${index + 1}`)));
  const routes: BoardRoute[] = [];
  for (const [index, element] of children(root, "rte").entries()) {
    if (routes.length >= maxTracks) throw new Error("Split the GPX into files with no more than 24 routes or track segments.");
    const points = children(element, "rtept");
    if (points.length < 2) continue;
    if (points.length > maxPoints) throw new Error("This GPX route contains too many points.");
    const path = points.map(readPoint);
    const count = Math.min(points.length, maxRouteStops);
    const stops = Array.from({ length: count }, (_, index) => {
      const point = Math.round(index * (points.length - 1) / (count - 1));
      return routeStop(path[point], nameFor(points[point], `Stop ${index + 1}`));
    });
    routes.push({ id: generateUniqueID(), name: nameFor(element, `Route ${index + 1}`), mode: "walking", stops, importedPath: path });
  }

  for (const [index, track] of children(root, "trk").entries()) {
    const title = nameFor(track, `Track ${index + 1}`);
    const segments = children(track, "trkseg").map((segment) => children(segment, "trkpt")).filter((points) => points.length >= 2);
    for (const [number, points] of segments.entries()) {
      if (points.length > maxPoints) throw new Error("This GPX track contains too many points.");
      const path = points.map(readPoint);
      const matching = segments.length === 1 && routes.find((route) => {
        if (route.name !== title) return false;
        const first = route.stops[0], last = route.stops.at(-1)!;
        const from = path[0], to = path.at(-1)!;
        const near = (a: [number, number], stop: BoardRouteStop) => Math.abs(a[0] - stop.lng) < 0.001 && Math.abs(a[1] - stop.lat) < 0.001;
        return near(from, first) && near(to, last);
      });
      if (matching) matching.importedPath = path;
      else {
        if (routes.length >= maxTracks) throw new Error("Split the GPX into files with no more than 24 routes or track segments.");
        routes.push({
        id: generateUniqueID(), mode: "walking", name: segments.length === 1 ? title : `${title.slice(0, 106)} (${number + 1})`,
        stops: [routeStop(path[0], "Track start"), routeStop(path.at(-1)!, "Track finish")], importedPath: path,
        });
      }
    }
  }
  if (!places.length && !routes.length) throw new Error("This GPX contains no waypoints or routes with at least two points.");
  return { places, routes };
}

const xmlText = (text: string) => text.replace(/[<>&]/g, (char) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[char]!);
export function exportBoardGpx(places: BoardPlace[], route?: BoardRoute) {
  const waypoint = (tag: string, place: BoardPlace | BoardRouteStop) =>
    `<${tag} lat="${place.lat}" lon="${place.lng}"><name>${xmlText(place.name)}</name></${tag}>`;
  const lines = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<gpx version="1.1" creator="Kanri" xmlns="http://www.topografix.com/GPX/1/1">',
    ...places.map((place) => waypoint("wpt", place)),
  ];
  if (route) {
    const name = `<name>${xmlText(route.name)}</name>`;
    lines.push(`<rte>${name}`, ...route.stops.map((stop) => waypoint("rtept", stop)), "</rte>");
    if (route.estimate || route.importedPath) {
      lines.push(`<trk>${name}<trkseg>`, ...routeGeometry(route).map(([lng, lat]) => `<trkpt lat="${lat}" lon="${lng}"/>`), "</trkseg></trk>");
    }
  }
  return `${[...lines, "</gpx>"].join("\n")}\n`;
}
