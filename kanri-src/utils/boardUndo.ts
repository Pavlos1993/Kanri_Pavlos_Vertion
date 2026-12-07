import type { Board } from "@/types/kanban-types";

export function boardState(board: Board) {
  const { lastEdited: _lastEdited, agentJobResults: _jobs, handledAgentReplies: _replies, ...state } = board;
  return JSON.stringify(state);
}

interface Edit {
  before: string;
  after: string;
  label: string;
  group?: string;
  time: number;
}

export class BoardUndo {
  private past: Edit[] = [];
  private future: Edit[] = [];

  clear() {
    this.past = [];
    this.future = [];
  }

  record(before: string, after: string, label: string, group?: string, now = Date.now()) {
    if (before === after) return;
    this.future = [];
    const last = this.past.at(-1);
    if (group && last?.group === group && last.after === before && now - last.time < 300) {
      last.after = after;
      last.time = now;
      return;
    }
    this.past.push({ before, after, label, group, time: now });
    let size = 0;
    this.past = this.past.reverse().filter((edit, index) => {
      size += edit.before.length + edit.after.length;
      return index < 30 && size <= 8_000_000;
    }).reverse();
  }

  peek(redo: boolean) {
    return (redo ? this.future : this.past).at(-1);
  }

  step(redo: boolean, current: string) {
    const edit = this.peek(redo);
    if (!edit || (redo ? edit.before : edit.after) !== current) return;
    (redo ? this.future : this.past).pop();
    (redo ? this.past : this.future).push(edit);
    return { label: edit.label, board: JSON.parse(redo ? edit.after : edit.before) as Board };
  }
}
