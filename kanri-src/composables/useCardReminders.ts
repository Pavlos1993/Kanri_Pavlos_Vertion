export interface CardReminder {
  boardId: string;
  cardId: string;
  title: string;
  note: string;
  at: string;
  advanceMinutes?: number;
  read: boolean;
}

export function reminderAlertTime(reminder: Pick<CardReminder, "at" | "advanceMinutes">) {
  return Date.parse(reminder.at) - (reminder.advanceMinutes ?? 0) * 60_000;
}

const storageKey = "personalCardReminders:v1";

export function useCardReminders() {
  const store = useTauriStore().store;
  const reminders = useState<CardReminder[]>(storageKey, () => []);
  const now = useState("cardReminderClock", () => 0);
  const loaded = useState("cardRemindersLoaded", () => false);
  const loadError = useState("cardRemindersLoadError", () => "");
  const due = computed(() => reminders.value.filter((entry) => reminderAlertTime(entry) <= now.value)
    .sort((a, b) => reminderAlertTime(b) - reminderAlertTime(a)));

  function tick() {
    now.value = Date.now();
  }

  async function load() {
    if (loaded.value || loading) return;
    loading = true;
    try {
      reminders.value = await store.get(storageKey) ?? [];
      loaded.value = true;
      loadError.value = "";
      tick();
    } catch {
      loadError.value = "Could not load card reminders. Brewlane will retry.";
    } finally {
      loading = false;
    }
  }

  function find(boardId: string, cardId?: string) {
    return reminders.value.find((entry) => entry.boardId === boardId && entry.cardId === cardId);
  }

  function change(update: (entries: CardReminder[]) => CardReminder[]) {
    const next = writes.then(async () => {
      if (!loaded.value) throw new Error("Card reminders are still loading.");
      const previous = reminders.value;
      const updated = update(previous);
      await store.set(storageKey, updated);
      try {
        await store.save();
      } catch (error) {
        await store.set(storageKey, previous);
        throw error;
      }
      reminders.value = updated;
      tick();
    });
    writes = next.catch(() => {});
    return next;
  }

  function save(boardId: string, cardId: string, entry?: CardReminder) {
    return change((entries) => {
      const remaining = entries.filter((item) => item.boardId !== boardId || item.cardId !== cardId);
      return entry ? [...remaining, entry] : remaining;
    });
  }

  function markRead(entry?: CardReminder) {
    const cutoff = now.value;
    return change((entries) => entries.map((item) =>
      (entry ? item.boardId === entry.boardId && item.cardId === entry.cardId && reminderAlertTime(item) === reminderAlertTime(entry) : reminderAlertTime(item) <= cutoff) ? { ...item, read: true } : item));
  }

  function move(boardId: string, cardId: string, destinationId: string, movedId: string) {
    if (!find(boardId, cardId)) return Promise.resolve();
    return change((entries) => entries.map((item) =>
      item.boardId === boardId && item.cardId === cardId
        ? { ...item, boardId: destinationId, cardId: movedId }
        : item));
  }

  return { due, find, load, loaded, loadError, markRead, move, now, save, tick };
}

let loading = false;
let writes: Promise<unknown> = Promise.resolve();
