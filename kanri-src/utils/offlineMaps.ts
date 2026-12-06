import { invoke } from "@tauri-apps/api/core";
import type OlMap from "ol/Map";
import type LayerGroup from "ol/layer/Group";
import VectorTileSource from "ol/source/VectorTile";
import TileImage from "ol/source/TileImage";

export const mapStyleUrl = "https://tiles.openfreemap.org/styles/positron";

export async function offlineMapResponse(url: string) {
  const bytes = await invoke<ArrayBuffer>("read_offline_map_resource", { url });
  const image = new URL(url).pathname.endsWith(".png");
  return new Response(bytes, { headers: { "Content-Type": image ? "image/png" : "application/octet-stream" } });
}

export async function downloadMapArea(map: OlMap, basemap: LayerGroup) {
  const size = map.getSize();
  const view = map.getView();
  if (!size || (view.getZoom() ?? 0) < 8) throw new Error("Zoom in on the area you want offline.");
  const extent = view.calculateExtent(size);
  const resolution = view.getResolution()!;
  const response = await fetch(mapStyleUrl);
  if (!response.ok) throw new Error("Could not load the current map style.");
  const style = await response.json() as { sprite: string; sources: Record<string, { url?: string }> };
  const urls = new Set([mapStyleUrl, ...Object.values(style.sources).flatMap(({ url }) => url ? [url] : [])]);
  if (typeof style.sprite === "string") {
    for (const suffix of [".json", ".png", "@2x.json", "@2x.png"]) urls.add(style.sprite + suffix);
  }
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
