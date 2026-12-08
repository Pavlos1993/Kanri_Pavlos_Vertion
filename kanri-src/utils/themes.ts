/* SPDX-FileCopyrightText: Copyright (c) 2022-2025 trobonox <hello@trobo.dev>

SPDX-License-Identifier: GPL-3.0-or-later

Kanri is an offline Kanban board app made using Tauri and Nuxt.
Copyright (C) 2022-2025 trobonox <hello@trobo.dev>

This program is free software: you can redistribute it and/or modify
it under the terms of the GNU General Public License as published by
the Free Software Foundation, either version 3 of the License, or
(at your option) any later version.

This program is distributed in the hope that it will be useful,
but WITHOUT ANY WARRANTY; without even the implied warranty of
MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
GNU General Public License for more details.

You should have received a copy of the GNU General Public License
along with this program.  If not, see <https://www.gnu.org/licenses/>.
*/

import type { Theme } from "@/types/kanban-types";

const brewLime = "#F0FFAD";
const espresso = "#222019";
const oat = "#F7F5ED";
const deepOlive = "#29321E";

export const light: Theme = {
  accent: deepOlive,
  accentDarker: espresso,
  bgPrimary: oat,
  elevation1: "#EEEBDF",
  elevation2: "#E4E0D3",
  elevation3: "#D6D1C2",
  text: espresso,
  textButtons: brewLime,
  textD1: "#3F3C31",
  textD2: "#494436",
  textD3: "#534B3A",
  textD4: "#5D5542",
} as const;

export const dark: Theme = {
  accent: brewLime,
  accentDarker: "#DCEB96",
  bgPrimary: espresso,
  elevation1: "#2B2920",
  elevation2: "#343227",
  elevation3: "#403E31",
  text: oat,
  textButtons: espresso,
  textD1: "#E7E3D4",
  textD2: "#D4CEBC",
  textD3: "#C1B9A5",
  textD4: "#B4AA95",
} as const;

export const catppuccin: Theme = {
  accent: "#f28fad",
  accentDarker: "#c97790",
  bgPrimary: "#1e1e2e",
  elevation1: "#302d41",
  elevation2: "#575268",
  elevation3: "#6e6c7e",
  text: "#f4f4f5",
  textButtons: "#1a1826",
  textD1: "#e4e4e7",
  textD2: "#d4d4d8",
  textD3: "#a1a1aa",
  textD4: "#71717a",
} as const;

export default {
  catppuccin,
  dark,
  light,
};
