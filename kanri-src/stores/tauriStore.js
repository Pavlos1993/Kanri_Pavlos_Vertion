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

import { defineStore } from "pinia";
import { markRaw } from "vue";
import { LazyStore } from "@tauri-apps/plugin-store";

import { collectSnapshots, snapshotKey } from "@/utils/boardRecovery";

class KanriStore extends LazyStore {
  #boardWrites = Promise.resolve();

  get(key) {
    if (key === "boards" || key === snapshotKey) {
      return this.#boardWrites.then(() => super.get(key));
    }
    return super.get(key);
  }

  set(key, value) {
    if (key !== "boards") return super.set(key, value);
    return this.writeBoards(value);
  }

  writeBoards(boards, { checkpoint = false } = {}) {
    // Capture before the caller can mutate its reactive boards again.
    const next = JSON.parse(JSON.stringify(boards));
    return this.#queueBoardWrite(() => this.#commitBoards(next, checkpoint));
  }

  appendBoard(board) {
    return this.#queueBoardWrite(async () => {
      const current = await super.get("boards") ?? [];
      await this.#commitBoards([...current, board], false, current);
    });
  }

  async #commitBoards(next, checkpoint, previous) {
    previous ??= await super.get("boards") ?? [];
    const history = await super.get(snapshotKey) ?? [];
    const snapshots = collectSnapshots(history, previous, next, checkpoint);
    if (snapshots !== history) {
      await super.set(snapshotKey, snapshots);
      await super.save();
    }
    await super.set("boards", next);
    await super.save();
  }

  #queueBoardWrite(work) {
    const result = this.#boardWrites.then(work);
    this.#boardWrites = result.catch(() => {});
    return result;
  }
}

export const useTauriStore = defineStore("tauriStore", {
  state: () => {
    return { store: markRaw(new KanriStore(".kanri.dat")) };
  },
});
