export type LocalMessage = { role: "user" | "assistant"; content: string };

export type LocalConversation = {
  id: string;
  title: string;
  messages: LocalMessage[];
  updated_at?: string;
};

const STORAGE_KEY = "aysec-conversations";
const MAX_CONVERSATIONS = 30;

function readAll(): LocalConversation[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (c): c is LocalConversation =>
        c && typeof c.id === "string" && typeof c.title === "string" && Array.isArray(c.messages)
    );
  } catch {
    return [];
  }
}

function writeAll(conversations: LocalConversation[]): LocalConversation[] {
  if (typeof window === "undefined") return conversations;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(conversations.slice(0, MAX_CONVERSATIONS)));
  } catch {
    // storage full or unavailable
  }
  return conversations;
}

function sortNewest(conversations: LocalConversation[]): LocalConversation[] {
  return conversations.sort(
    (a, b) => new Date(b.updated_at ?? 0).getTime() - new Date(a.updated_at ?? 0).getTime()
  );
}

export function loadLocalConversations(): LocalConversation[] {
  return sortNewest(readAll());
}

/** Returns the saved conversation id so the caller can track the active chat. */
export function saveLocalConversation(messages: LocalMessage[], id: string | null): string {
  const all = readAll();
  const now = new Date().toISOString();
  const title = messages.find((m) => m.role === "user")?.content.slice(0, 55) || "New chat";
  const existing = id ? all.find((c) => c.id === id) : undefined;

  if (existing) {
    existing.title = title;
    existing.messages = messages;
    existing.updated_at = now;
    writeAll(all);
    return existing.id;
  }

  const created: LocalConversation = {
    id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    title,
    messages,
    updated_at: now,
  };
  all.unshift(created);
  writeAll(sortNewest(all));
  return created.id;
}

export function deleteLocalConversation(id: string): LocalConversation[] {
  return sortNewest(writeAll(readAll().filter((c) => c.id !== id)));
}
