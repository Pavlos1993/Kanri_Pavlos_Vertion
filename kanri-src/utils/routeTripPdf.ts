import { PDFArray, PDFHexString, PDFName, rgb, type PDFPage } from "pdf-lib";
import type { BoardRoute, BoardRouteStop } from "@/types/kanban-types";
import { a4Page, createBoardPdf, wrapPdfText } from "@/utils/boardPdf";
import { formatRouteDistance, formatRouteDuration, routeGeometry, routeModeLabel } from "@/utils/boardRoutes";
import { calculateRouteTiming, formatRouteTime, routeDateConflict } from "@/utils/routeTiming";
import { forecastForDate, loadPlaceForecast, weatherForecastWindow } from "@/utils/placeWeather";

interface TripStop extends BoardRouteStop {
  notes?: string;
}

export type TripRoute = Omit<BoardRoute, "stops"> & { stops: TripStop[] };

const ink = rgb(0.10, 0.15, 0.20);
const muted = rgb(0.34, 0.40, 0.46);
const accent = rgb(0.06, 0.32, 0.52);
const paper = rgb(0.95, 0.97, 0.98);
const rule = rgb(0.81, 0.86, 0.90);
const white = rgb(1, 1, 1);
const margin = 44;
const width = a4Page[0] - 2 * margin;

function coordinate(stop: BoardRouteStop) {
  return `${stop.lat.toFixed(5)}, ${stop.lng.toFixed(5)}`;
}

function mapsUrl(action: "search" | "dir", params: Record<string, string>) {
  return `https://www.google.com/maps/${action}/?${new URLSearchParams({ api: "1", ...params })}`;
}

function addLink(page: PDFPage, url: string, x: number, y: number, textWidth: number) {
  const { context } = page.doc;
  const annotation = context.register(context.obj({
    Type: "Annot", Subtype: "Link", Rect: [x, y - 2, x + textWidth, y + 11], Border: [0, 0, 0],
    A: { S: "URI", URI: PDFHexString.fromText(url) },
  }));
  const annots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
  if (annots) annots.push(annotation);
  else page.node.set(PDFName.of("Annots"), context.obj([annotation]));
}

type Point = [number, number];

function drawOverview(page: PDFPage, route: TripRoute, top: number, draw: (text: string, x: number, y: number, size: number, color: typeof ink) => void) {
  const height = 152;
  const bottom = top - height;
  const stops: Point[] = route.stops.map(({ lng, lat }) => [lng, lat]);
  const path = routeGeometry(route);
  const [referenceLng, referenceLat] = stops[0];
  const longitudeScale = Math.cos(referenceLat * Math.PI / 180);
  const project = ([lng, lat]: Point): Point => [(((lng - referenceLng + 540) % 360) - 180) * longitudeScale, lat];
  const points = [...stops, ...path].map(project);
  const xs = points.map(([x]) => x);
  const ys = points.map(([, y]) => y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const scale = Math.min((width - 72) / Math.max(maxX - minX, 0.0001), (height - 50) / Math.max(maxY - minY, 0.0001));
  const position = (point: Point) => {
    const [x, y] = project(point);
    return { x: margin + width / 2 + (x - (minX + maxX) / 2) * scale, y: bottom + height / 2 + (y - (minY + maxY) / 2) * scale };
  };

  page.drawRectangle({ x: margin, y: bottom, width, height, color: paper, borderColor: rule, borderWidth: 0.5 });
  draw("N ↑", margin + width - 34, top - 18, 9, muted);
  let previous = position(path[0]);
  for (const point of path.slice(1)) {
    const current = position(point);
    if (previous.x !== current.x || previous.y !== current.y) {
      page.drawLine({ start: previous, end: current, color: accent, thickness: 1.65,
        dashArray: route.estimate || route.importedPath ? undefined : [3, 3] });
    }
    previous = current;
  }
  const markers: Array<{ x: number; y: number }> = [];
  const offsets = [0, 20, -20, 40, -40, 60, -60, 80, -80, 100, -100, 120];
  stops.forEach((point, index) => {
    const pin = position(point);
    const x = offsets.map((offset) => pin.x + offset).find((candidate) =>
      candidate > margin + 10 && candidate < margin + width - 10 &&
      markers.every((prior) => Math.hypot(prior.x - candidate, prior.y - pin.y) >= 19)) ?? pin.x;
    const marker = { x, y: pin.y };
    markers.push(marker);
    if (x !== pin.x) page.drawLine({ start: pin, end: marker, color: muted, thickness: 0.6 });
    page.drawCircle({ ...marker, size: 8.5, color: accent, borderColor: white, borderWidth: 0.8 });
    const text = String(index + 1);
    draw(text, x - text.length * 2.6, marker.y - 3, 8, white);
  });
  return bottom;
}

async function weatherForStops(routes: TripRoute[], includeWeather: boolean, online: boolean, now: Date) {
  const { today, lastDay } = weatherForecastWindow(now);
  const results = new Map<TripStop, string>();
  const eligible: TripStop[] = [];
  for (const stop of routes.flatMap((route) => route.stops)) {
    if (!stop.visitDate) results.set(stop, "Set a visit date to include a forecast.");
    else if (stop.visitDate < today) results.set(stop, "Visit date has passed.");
    else if (stop.visitDate > lastDay) results.set(stop, "Visit date is beyond the nine-day forecast window.");
    else if (!includeWeather) results.set(stop, "Forecasts are disabled in Kanri.");
    else if (!online) results.set(stop, "Forecast unavailable offline.");
    else eligible.push(stop);
  }
  for (let first = 0; first < eligible.length; first += 4) {
    await Promise.all(eligible.slice(first, first + 4).map(async (stop) => {
      try {
        const forecast = forecastForDate(await loadPlaceForecast(stop.lat, stop.lng), stop.visitDate!);
        if (forecast) {
          const conditions = forecast.conditions ? `${forecast.conditions} around midday, ` : "";
          results.set(stop, `${conditions}${forecast.low} to ${forecast.high} °C, wind up to ${forecast.wind} km/h. Model updated ${new Date(forecast.updated).toLocaleString()}.`);
          return;
        }
      } catch {
        // The itinerary remains exportable if the weather service is unavailable.
      }
      results.set(stop, "Forecast unavailable at export time.");
    }));
  }
  return results;
}

export async function makeRouteTripPdf(title: string, routes: TripRoute[], includeWeather: boolean, online: boolean, now = new Date()) {
  const { document, font } = await createBoardPdf();
  const weather = await weatherForStops(routes, includeWeather, online, now);
  const date = new Intl.DateTimeFormat(undefined, { dateStyle: "long", timeZone: "UTC" });
  document.setTitle(`${title} trip itinerary`);
  document.setCreationDate(now);

  for (const [index, route] of routes.entries()) {
    if (!route.stops.length) continue;
    let page = document.addPage(a4Page);
    let y = a4Page[1] - margin;

    function draw(text: string, x: number, baseline: number, size: number, color = ink) {
      page.drawText(text, { x, y: baseline, size, font, color });
    }
    function paragraph(text: string, size = 10, color = ink) {
      for (const line of wrapPdfText(text, font, size, width)) {
        if (y < 60) newPage();
        draw(line, margin, y, size, color);
        y -= size + 5;
      }
    }
    function newPage() {
      page = document.addPage(a4Page);
      y = a4Page[1] - margin;
      paragraph(`Route ${index + 1} of ${routes.length} (continued)`, 11, accent);
      y -= 6;
    }
    function link(label: string, url: string, x = margin) {
      const w = font.widthOfTextAtSize(label, 10);
      draw(label, x, y, 10, accent);
      page.drawLine({ start: { x, y: y - 2 }, end: { x: x + w, y: y - 2 }, color: accent, thickness: 0.5 });
      addLink(page, url, x, y, w);
      return w;
    }

    paragraph(`Trip itinerary / Route ${index + 1} of ${routes.length}`, 10, accent);
    paragraph(title, 11, muted);
    y -= 8;
    paragraph(route.name, 23);
    paragraph(`From ${route.stops[0].name} to ${route.stops[route.stops.length - 1].name}`, 11);
    const total = route.estimate
      ? `${formatRouteDistance(route.estimate.distance)}, about ${formatRouteDuration(route.estimate.duration)}`
      : "Distance and travel time have not been calculated";
    paragraph(`${routeModeLabel[route.mode]} / ${route.stops.length} stops / ${total}`, 10, muted);
    const timing = calculateRouteTiming(route);
    if (timing) {
      const start = new Date(timing.start).toLocaleString();
      const finish = timing.finish === undefined ? "Finish estimate unavailable" : `Estimated finish ${formatRouteTime(timing.finish, timing.start)}`;
      paragraph(`Start ${start} / ${finish}`, 10, muted);
      if (timing.finishDelay) paragraph(`${formatRouteDuration(timing.finishDelay * 60)} past the finish-by time.`, 10);
    }
    y -= 6;
    if (y < 240) newPage();
    y = drawOverview(page, route, y, draw) - 14;
    paragraph(route.estimate?.path.length ? "Route overview based on saved routing geometry. North is up."
      : route.importedPath ? "Route overview based on the imported GPX track. North is up."
      : "Stop overview. Dotted lines show stop order; no route has been calculated.", 9, muted);
    y -= 5;

    for (const [stopIndex, stop] of route.stops.entries()) {
      if (y < 156) newPage();
      page.drawLine({ start: { x: margin, y }, end: { x: margin + width, y }, color: rule, thickness: 0.6 });
      y -= 16;
      paragraph(`${stopIndex + 1}. ${stop.name}`, 13);
      const visit = stop.visitDate ? date.format(new Date(`${stop.visitDate}T00:00:00Z`)) : "Visit date not set";
      paragraph(`${visit} / ${coordinate(stop)}`, 10, muted);
      const stopTiming = timing?.stops[stopIndex];
      if (timing && stopTiming?.arrival !== undefined) {
        const label = stopIndex ? "Estimated arrival" : "Start";
        const stay = stopTiming.stay ? ` / Stay ${formatRouteDuration(stopTiming.stay * 60)}` : "";
        paragraph(`${label} ${formatRouteTime(stopTiming.arrival, timing.start)}${stay}`);
        if (routeDateConflict(stopTiming.arrival, stop.visitDate)) paragraph("Estimated arrival is on a different day from the visit date.");
      }
      paragraph(`Weather: ${weather.get(stop)}`);
      const prior = route.stops[stopIndex - 1];
      if (prior) {
        const leg = route.estimate?.legs[stopIndex - 1];
        paragraph(`From ${prior.name}: ${leg ? `${formatRouteDistance(leg.distance)}, about ${formatRouteDuration(leg.duration)}` : "no distance or time estimate"}.`);
      }
      if (y < 60) newPage();
      const mapWidth = link("Open stop map", mapsUrl("search", { query: coordinate(stop) }));
      if (prior) link("Directions from previous stop", mapsUrl("dir", { origin: coordinate(prior), destination: coordinate(stop), travelmode: route.mode }), margin + mapWidth + 18);
      y -= 17;
      if (stop.notes) paragraph(`Notes: ${stop.notes}`);
      y -= 6;
    }
  }

  const pages = document.getPages();
  const generated = now.toLocaleString();
  for (const [index, page] of pages.entries()) {
    page.drawText(`Weather: MET Norway (CC BY 4.0), summarized in your device time zone. Exported ${generated}.`,
      { x: margin, y: 33, size: 7, font, color: muted });
    page.drawText(`Page ${index + 1} of ${pages.length}`, { x: margin, y: 20, size: 8, font, color: muted });
  }
  return document.save();
}
