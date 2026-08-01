"use client";

import {
  createContext,
  startTransition,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { apiFetch } from "@/lib/client/api";
import type { KnowledgeBase, QueryTrace, UserRecord } from "@/types";

interface LabContextValue {
  knowledgeBases: KnowledgeBase[];
  users: UserRecord[];
  knowledgeBaseId: string;
  setKnowledgeBaseId: (id: string) => void;
  userId: string;
  setUserId: (id: string) => void;
  selectedTrace: QueryTrace | null;
  setSelectedTrace: (trace: QueryTrace | null) => void;
  refreshCatalog: () => Promise<void>;
  loadingCatalog: boolean;
}

const LabContext = createContext<LabContextValue | null>(null);

export function LabProvider({ children }: { children: ReactNode }) {
  const [knowledgeBases, setKnowledgeBases] = useState<KnowledgeBase[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [knowledgeBaseId, setKnowledgeBaseId] = useState("");
  const [userId, setUserId] = useState("");
  const [selectedTrace, setSelectedTrace] = useState<QueryTrace | null>(null);
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [catalogVersion, setCatalogVersion] = useState(0);

  const refreshCatalog = async () => {
    setCatalogVersion((version) => version + 1);
    // Allow the effect to run before callers continue.
    await Promise.resolve();
  };

  useEffect(() => {
    const controller = new AbortController();

    async function loadCatalog() {
      startTransition(() => setLoadingCatalog(true));
      try {
        const [kbResponse, userResponse] = await Promise.all([
          apiFetch<{ knowledgeBases: KnowledgeBase[] }>("/api/knowledge-bases"),
          apiFetch<{ users: UserRecord[] }>("/api/users"),
        ]);
        if (controller.signal.aborted) return;

        startTransition(() => {
          setKnowledgeBases(kbResponse.knowledgeBases);
          setUsers(userResponse.users);
          setKnowledgeBaseId((current) => {
            if (
              current &&
              kbResponse.knowledgeBases.some((item) => item.id === current)
            ) {
              return current;
            }
            return kbResponse.knowledgeBases[0]?.id ?? "";
          });
          setUserId((current) => {
            if (current && userResponse.users.some((item) => item.id === current)) {
              return current;
            }
            return userResponse.users[0]?.id ?? "";
          });
          setLoadingCatalog(false);
        });
      } catch {
        if (!controller.signal.aborted) {
          startTransition(() => setLoadingCatalog(false));
        }
      }
    }

    void loadCatalog();
    return () => controller.abort();
  }, [catalogVersion]);

  const value = useMemo(
    () => ({
      knowledgeBases,
      users,
      knowledgeBaseId,
      setKnowledgeBaseId,
      userId,
      setUserId,
      selectedTrace,
      setSelectedTrace,
      refreshCatalog,
      loadingCatalog,
    }),
    [
      knowledgeBases,
      users,
      knowledgeBaseId,
      userId,
      selectedTrace,
      loadingCatalog,
    ],
  );

  return <LabContext.Provider value={value}>{children}</LabContext.Provider>;
}

export function useLabContext() {
  const context = useContext(LabContext);
  if (!context) {
    throw new Error("useLabContext must be used within LabProvider");
  }
  return context;
}
