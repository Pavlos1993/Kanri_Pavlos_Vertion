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

import { pruneBoardArchive, removeFromBoardArchive } from "@/utils/boardArchive";
import { activeSnapshots, collectSnapshots, snapshotKey } from "@/utils/boardRecovery";

class KanriStore extends LazyStore {
  #boardWrites = Promise.resolve();
  #savedBoards;
  #history;

  get(key) {
    if (key === "boards") {
      return this.#queueBoardWrite(async () => {
        const boards = await super.get(key);
        if (!boards) return boards;
        const now = Date.now();
        const retained = boards.map((board) => pruneBoardArchive(board, now));
        if (retained.some((board, index) => board !== boards[index])) {
          await this.#commitBoards(retained, false);
        }
        return retained;
      });
    }
    if (key === snapshotKey) {
      return this.#boardWrites.then(async () => activeSnapshots(await this.#readHistory()));
    }
    return super.get(key);
  }

  set(key, value) {
    if (key !== "boards") return super.set(key, value);
    return this.writeBoards(value);
  }

  writeBoards(boards, { checkpoint = false, archiveDeletion } = {}) {
    // Capture before the caller can mutate its reactive boards again.
    const next = JSON.parse(JSON.stringify(boards));
    return this.#queueBoardWrite(() => this.#commitBoards(next, checkpoint, archiveDeletion));
  }

  appendBoard(board) {
    return this.#queueBoardWrite(async () => {
      const current = await this.#readBoards();
      const copy = JSON.parse(JSON.stringify(board));
      await this.#commitBoards([...current, copy], false);
    });
  }

  reset() {
    return this.#queueBoardWrite(async () => {
      this.#savedBoards = undefined;
      this.#history = undefined;
      await super.reset();
      await super.save();
    });
  }

  async #readBoards() {
    return this.#savedBoards ??= await super.get("boards") ?? [];
  }

  async #readHistory() {
    return this.#history ??= await super.get(snapshotKey) ?? [];
  }

  async #commitBoards(next, checkpoint, archiveDeletion) {
    const now = Date.now();
    next = next.map((board) => pruneBoardArchive(board, now));
    const previous = (await this.#readBoards()).map((board) => {
      const retained = pruneBoardArchive(board, now);
      return archiveDeletion ? removeFromBoardArchive(retained, archiveDeletion) : retained;
    });
    const history = await this.#readHistory();
    const snapshots = collectSnapshots(history, previous, next, checkpoint, now);
    try {
      if (snapshots !== history) {
        await super.set(snapshotKey, snapshots);
        if (checkpoint || snapshots.some((entry) => entry.reason === "deleted" && !history.includes(entry))) {
          await super.save();
        }
      }
      await super.set("boards", next);
      await super.save();
      this.#savedBoards = next;
      this.#history = snapshots;
    } catch (error) {
      this.#savedBoards = undefined;
      this.#history = undefined;
      throw error;
    }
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
