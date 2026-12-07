import { invoke } from "@tauri-apps/api/core";
import type OlMap from "ol/Map";
import type LayerGroup from "ol/layer/Group";
import VectorTileSource from "ol/source/VectorTile";
import TileImage from "ol/source/TileImage";
import { fromLonLat, get as getProjection } from "ol/proj";
import { routeGeometry } from "@/utils/boardRoutes";
import type { BoardRoute } from "@/types/kanban-types";

export const mapStyleUrl = "https://tiles.openfreemap.org/styles/positron";

export async function offlineMapResponse(url: string) {
  const bytes = await invoke<ArrayBuffer>("read_offline_map_resource", { url });
  const image = new URL(url).pathname.endsWith(".png");
  return new Response(bytes, { headers: { "Content-Type": image ? "image/png" : "application/octet-stream" } });
}

async function mapResources() {
  const response = await fetch(mapStyleUrl);
  if (!response.ok) throw new Error("Could not load the current map style.");
  const style = await response.json() as { sprite: string; sources: Record<string, { url?: string }> };
  const urls = new Set([mapStyleUrl, ...Object.values(style.sources).flatMap(({ url }) => url ? [url] : [])]);
  if (typeof style.sprite === "string") {
    for (const suffix of [".json", ".png", "@2x.json", "@2x.png"]) urls.add(style.sprite + suffix);
  }
  return urls;
}

export async function downloadMapArea(map: OlMap, basemap: LayerGroup) {
  const size = map.getSize();
  const view = map.getView();
  if (!size || (view.getZoom() ?? 0) < 8) throw new Error("Zoom in on the area you want offline.");
  const extent = view.calculateExtent(size);
  const resolution = view.getResolution()!;
  const urls = await mapResources();
  const metadataCount = urls.size;
  const projection = view.getProjection();
  for (const layer of basemap.getLayers().getArray()) {
    if (!("getSource" in layer) || typeof layer.getSource !== "function") continue;
    const source = layer.getSource();
    if (!(source instanceof VectorTileSource || source instanceof TileImage)) continue;
    const grid = source.getTileGrid();
    if (!grid) continue;
    const current = grid.getZForResolution(resolution);
    const getUrl = source.getTileUrlFunction();
    for (let z = Math.max(grid.getMinZoom(), current - 2); z <= Math.min(grid.getMaxZoom(), current + 1); z++) {
      const area = grid.getTileRangeForExtentAndZ(extent, z);
      const full = grid.getFullTileRange(z);
      if (!full) continue;
      for (let x = Math.max(area.minX, full.minX); x <= Math.min(area.maxX, full.maxX); x++) {
        for (let y = Math.max(area.minY, full.minY); y <= Math.min(area.maxY, full.maxY); y++) {
          const url = getUrl([z, x, y], 1, projection);
          if (url) urls.add(url);
          if (urls.size > 200) throw new Error("Zoom in to download a smaller area.");
        }
      }
    }
  }
  if (urls.size === metadataCount) throw new Error("Wait for the map to load before downloading the area.");
  const bytes = await invoke<number>("download_offline_map_resources", { urls: [...urls] });
  return bytes;
}


export function routeMapKey(route: BoardRoute) {
  let hash = route.estimate || route.importedPath ? 2166136261 : 2166136260;
  for (const [lng, lat] of [...routeGeometry(route), ...route.stops.map((stop) => [stop.lng, stop.lat] as const)]) {
    hash = Math.imul(hash ^ Math.round(lng * 100000), 16777619);
    hash = Math.imul(hash ^ Math.round(lat * 100000), 16777619);
  }
  return (hash >>> 0).toString(16);
}

export async function downloadRouteMap(route: BoardRoute, basemap: LayerGroup) {
  const projection = getProjection("EPSG:3857")!;
  const stops = route.stops.map(({ lng, lat }) => fromLonLat([lng, lat]));
  const corridor = route.estimate || route.importedPath ? routeGeometry(route).map((point) => fromLonLat(point)) : [];
  const sources = [...new Set(basemap.getLayers().getArray().flatMap((layer) => {
    if (!("getSource" in layer) || typeof layer.getSource !== "function") return [];
    const source = layer.getSource();
    return source instanceof VectorTileSource || source instanceof TileImage ? [source] : [];
  }))];
  const urls = await mapResources();
  const metadataCount = urls.size;
  if (!sources.length) throw new Error("Wait for the map style to load, then retry.");
  let routeZoom: number | undefined;
  let stopZoom: number | undefined;

  function addTier(z: number, alongRoute: boolean) {
    const tier = new Set<string>();
    const limit = 200 - urls.size;
    for (const source of sources) {
      const grid = source.getTileGrid();
      if (!grid || z < grid.getMinZoom() || z > grid.getMaxZoom()) continue;
      const full = grid.getFullTileRange(z);
      if (!full) continue;
      const getUrl = source.getTileUrlFunction();
      const rawSize = grid.getTileSize(z);
      const resolution = grid.getResolution(z);
      const step = (typeof rawSize === "number" ? rawSize : Math.min(...rawSize)) * resolution / 2;
      if (!Number.isFinite(step) || step <= 0) continue;
      function at(point: number[], radius: number) {
        const [, tx, ty] = grid!.getTileCoordForCoordAndZ(point, z);
        for (let x = Math.max(tx - radius, full!.minX); x <= Math.min(tx + radius, full!.maxX); x++) {
          for (let y = Math.max(ty - radius, full!.minY); y <= Math.min(ty + radius, full!.maxY); y++) {
            const url = getUrl([z, x, y], 1, projection);
            if (url && !urls.has(url)) tier.add(url);
            if (tier.size > limit) return false;
          }
        }
        return true;
      }
      for (const point of stops) if (!at(point, alongRoute ? 0 : 1)) return false;
      if (!alongRoute) continue;
      for (let index = 1; index < corridor.length; index++) {
        const [x, y] = corridor[index - 1];
        const [endX, endY] = corridor[index];
        const dx = endX - x, dy = endY - y;
        const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / step));
        if (count > 10000) return false;
        for (let sample = 0; sample <= count; sample++) {
          if (!at([x + dx * sample / count, y + dy * sample / count], 1)) return false;
        }
      }
    }
    if (!tier.size) return false;
    for (const url of tier) urls.add(url);
    return true;
  }

  for (let zoom = 6; zoom <= 12; zoom++) {
    if (!addTier(zoom, true)) break;
    if (corridor.length) routeZoom = zoom;
    stopZoom = zoom;
  }
  for (let zoom = (stopZoom ?? 5) + 1; zoom <= 14; zoom++) {
    if (!addTier(zoom, false)) break;
    stopZoom = zoom;
  }
  if (urls.size === metadataCount) throw new Error("This trip is too large to download in one go. Download individual areas instead.");
  const bytes = await invoke<number>("download_offline_map_resources", { urls: [...urls] });
  return { bytes, routeZoom, stopZoom, key: routeMapKey(route) };
}
