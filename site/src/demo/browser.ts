type Listener = (changes: Record<string, { oldValue?: unknown; newValue?: unknown }>, area: string) => void;

const KEY = 'curriculum-map-demo';
const listeners = new Set<Listener>();
let data: Record<string, unknown> = load();

function load(): Record<string, unknown> {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? '{}');
  } catch {
    return {};
  }
}

function persist(): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage blocked, the demo still works until reload
  }
}

const clone = <T>(v: T): T => structuredClone(v);

export const browser = {
  storage: {
    local: {
      async get(keys: null | string | string[]): Promise<Record<string, unknown>> {
        if (keys === null) return clone(data);
        const list = typeof keys === 'string' ? [keys] : keys;
        return Object.fromEntries(list.filter((k) => k in data).map((k) => [k, clone(data[k])]));
      },
      async set(items: Record<string, unknown>): Promise<void> {
        const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
        for (const [k, v] of Object.entries(items)) {
          changes[k] = { oldValue: data[k], newValue: v };
          data[k] = clone(v);
        }
        persist();
        queueMicrotask(() => listeners.forEach((l) => l(changes, 'local')));
      },
    },
    onChanged: {
      addListener: (l: Listener) => void listeners.add(l),
      removeListener: (l: Listener) => void listeners.delete(l),
    },
  },
};

export function hasDemoData(): boolean {
  return Object.keys(data).length > 0;
}

export function resetDemoData(seed: Record<string, unknown>): void {
  data = clone(seed);
  persist();
}
