import type { Tag } from "@/types/kanban-types";

export function tagColor(tag: Tag) {
  const legacyColor = tag.style?.match(/(?:^|;)\s*background-color\s*:\s*(#[\da-f]{6})\s*(?:;|$)/i)?.[1];
  return /^#[\da-f]{6}$/i.test(tag.color ?? "") ? tag.color! : legacyColor;
}

export function tagColors(tag: Tag) {
  const backgroundColor = tagColor(tag);
  if (!backgroundColor) return undefined;
  const channels = [1, 3, 5].map((offset) => {
    const channel = parseInt(backgroundColor.slice(offset, offset + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * channels[0] + 0.7152 * channels[1] + 0.0722 * channels[2];
  return { backgroundColor, color: luminance >= 0.179 ? "#000000" : "#ffffff" };
}

export function tagStyle(tag: Tag) {
  const style = tagColors(tag);
  return style ? `background-color: ${style.backgroundColor}; color: ${style.color}` : undefined;
}
