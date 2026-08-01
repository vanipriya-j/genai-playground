import type {
  DocumentPermission,
  DocumentRecord,
  UserRecord,
} from "@/types";

export interface PermissionDecision {
  allowed: boolean;
  reason?: string;
}

/**
 * Permission checks run server-side before evidence is sent to the model.
 * Platform administrators bypass team/role checks but still respect can_read=false.
 */
export function evaluateDocumentPermission(options: {
  document: DocumentRecord;
  user: UserRecord | null;
  permissions: DocumentPermission[];
}): PermissionDecision {
  const { document, user, permissions } = options;

  if (!user) {
    return { allowed: false, reason: "permission: missing user identity" };
  }

  if (document.status !== "active") {
    return { allowed: false, reason: "permission: inactive document" };
  }

  const isAdmin =
    user.role === "Platform Administrator" || user.team === "platform";

  const relevant = permissions.filter(
    (permission) => permission.document_id === document.id,
  );

  if (relevant.length === 0) {
    // Default policy: team ownership or public classification.
    if (document.classification === "public") {
      return { allowed: true };
    }
    if (isAdmin) return { allowed: true };
    if (document.team && document.team === user.team) {
      return { allowed: true };
    }
    return { allowed: false, reason: "permission: team mismatch" };
  }

  for (const permission of relevant) {
    if (!permission.can_read) {
      continue;
    }

    if (
      permission.minimum_clearance_level > user.clearance_level &&
      !isAdmin
    ) {
      continue;
    }

    if (permission.team && permission.team !== user.team && !isAdmin) {
      continue;
    }

    if (permission.role && permission.role !== user.role && !isAdmin) {
      continue;
    }

    return { allowed: true };
  }

  // Produce a specific rejection reason for teaching traces.
  const clearanceReject = relevant.some(
    (permission) =>
      permission.can_read &&
      permission.minimum_clearance_level > user.clearance_level,
  );
  if (clearanceReject && !isAdmin) {
    return { allowed: false, reason: "permission: insufficient clearance" };
  }

  const roleReject = relevant.some(
    (permission) =>
      permission.can_read && permission.role && permission.role !== user.role,
  );
  if (roleReject && !isAdmin) {
    return { allowed: false, reason: "permission: role mismatch" };
  }

  const teamReject = relevant.some(
    (permission) =>
      permission.can_read && permission.team && permission.team !== user.team,
  );
  if (teamReject && !isAdmin) {
    return { allowed: false, reason: "permission: team mismatch" };
  }

  return { allowed: false, reason: "permission: denied" };
}
