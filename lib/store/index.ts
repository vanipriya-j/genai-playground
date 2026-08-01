import { getConfig } from "@/lib/config";
import { getMemoryStore } from "@/lib/store/memory-store";
import { SupabaseStore } from "@/lib/store/supabase-store";
import type { DataStore } from "@/lib/store/types";

const globalStore = globalThis as typeof globalThis & {
  __genaiSupabaseStore?: SupabaseStore;
};

export function getStore(): DataStore {
  const config = getConfig();
  if (config.storeMode === "memory") {
    return getMemoryStore();
  }

  if (!globalStore.__genaiSupabaseStore) {
    globalStore.__genaiSupabaseStore = new SupabaseStore();
  }
  return globalStore.__genaiSupabaseStore;
}

export type { DataStore } from "@/lib/store/types";
