import { readFile, readdir } from "fs/promises";
import path from "path";
import { getConfig, resetConfigCache } from "@/lib/config";
import { ingestDocument } from "@/lib/ingestion/ingest";
import { getMemoryStore } from "@/lib/store/memory-store";
import { getStore } from "@/lib/store";

async function main() {
  process.env.DATA_STORE = process.env.DATA_STORE ?? "memory";
  process.env.AI_PROVIDER = process.env.AI_PROVIDER ?? "mock";
  resetConfigCache();

  const store = getStore();
  const config = getConfig();
  if (store.reset) {
    await store.reset();
  }

  const kb = await store.createKnowledgeBase({
    name: "Incident Management",
    description:
      "Demo knowledge base for P1 incident response, deployment, HR and finance policies.",
  });

  const datasetDir = path.join(process.cwd(), "datasets/incident-management");
  const files = (await readdir(datasetDir)).filter((file) =>
    /\.(md|txt|csv|json)$/i.test(file),
  );

  for (const fileName of files) {
    if (fileName === "evaluation-questions.json") continue;

    const fullPath = path.join(datasetDir, fileName);
    const buffer = await readFile(fullPath);
    const storagePath = `seed/${kb.id}/${fileName}`;
    await store.saveFile(storagePath, buffer, "text/plain");

    const isV1 = fileName.includes("v1");
    const team = fileName.startsWith("hr")
      ? "hr"
      : fileName.startsWith("finance")
        ? "finance"
        : "devops";

    const document = await store.createDocument({
      knowledge_base_id: kb.id,
      title: fileName.replace(/\.[^.]+$/, ""),
      file_name: fileName,
      file_type: fileName.endsWith(".csv")
        ? "text/csv"
        : fileName.endsWith(".json")
          ? "application/json"
          : "text/markdown",
      storage_path: storagePath,
      status: isV1 ? "archived" : "active",
      version: isV1 ? 1 : 2,
      team,
      classification:
        team === "finance"
          ? "restricted"
          : team === "hr"
            ? "confidential"
            : fileName.includes("runbook")
              ? "confidential"
              : "internal",
      environment: "production",
      extracted_text: buffer.toString("utf8"),
    });

    if (config.storeMode === "memory") {
      getMemoryStore().upsertPermission({
        document_id: document.id,
        team,
        role: null,
        minimum_clearance_level: team === "finance" ? 2 : 1,
        can_read: true,
      });
    }

    await ingestDocument({
      documentId: document.id,
      chunkConfig: {
        chunkSize: 500,
        chunkOverlap: 75,
        strategy: "paragraph",
      },
    });

    console.log(`Seeded ${fileName}`);
  }

  console.log(`Knowledge base ready: ${kb.id}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
