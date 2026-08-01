import type { DocumentRecord, MetadataFilters } from "@/types";

export function documentMatchesFilters(
  document: DocumentRecord,
  filters?: MetadataFilters,
): { passed: boolean; reason?: string } {
  if (!filters) return { passed: true };

  if (filters.team && document.team !== filters.team) {
    return { passed: false, reason: "metadata: team mismatch" };
  }

  if (filters.status && document.status !== filters.status) {
    return { passed: false, reason: "metadata: status mismatch" };
  }

  if (
    filters.classification &&
    document.classification !== filters.classification
  ) {
    return { passed: false, reason: "metadata: classification mismatch" };
  }

  if (filters.environment && document.environment !== filters.environment) {
    return { passed: false, reason: "metadata: environment mismatch" };
  }

  if (filters.documentId && document.id !== filters.documentId) {
    return { passed: false, reason: "metadata: document mismatch" };
  }

  if (
    typeof filters.minimumVersion === "number" &&
    document.version < filters.minimumVersion
  ) {
    return { passed: false, reason: "metadata: version too low" };
  }

  return { passed: true };
}
