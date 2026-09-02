/**
 * StatusBadge.jsx — one badge component for every status vocabulary
 * (inspection status, priority, checklist answer, severity, VC status,
 * sync op status). Keeps screens free of color logic.
 */
import React from "react";
import { Badge } from "./ui";
import {
  PRIORITY_META, STATUS_LABELS, CHECK_ANSWER_META, SEVERITY_META,
  VC_STATUS_META, OP_STATUS_META,
} from "../constants";

export function InspectionStatusBadge({ status, size }) {
  const meta = {
    assigned: { label: STATUS_LABELS.assigned, color: "#1D4ED8", bg: "#E8EFFD", icon: "time-outline" },
    in_progress: { label: STATUS_LABELS.in_progress, color: "#B45309", bg: "#FEF3E2", icon: "hourglass-outline" },
    completed: { label: STATUS_LABELS.completed, color: "#1E7B45", bg: "#E8F5EE", icon: "checkmark-circle-outline" },
    pending_sync: { label: STATUS_LABELS.pending_sync, color: "#B45309", bg: "#FEF3E2", icon: "cloud-upload-outline" },
    synced: { label: STATUS_LABELS.synced, color: "#1E7B45", bg: "#E8F5EE", icon: "cloud-done-outline" },
  }[status] || { label: status, color: "#5B6B7C", bg: "#EEF2F6" };
  return <Badge label={meta.label} color={meta.color} bg={meta.bg} icon={meta.icon} size={size} />;
}

export function PriorityBadge({ priority }) {
  const meta = PRIORITY_META[priority] || PRIORITY_META.medium;
  return <Badge label={meta.label} color={meta.color} bg={meta.bg} icon="flag-outline" />;
}

export function ChecklistAnswerBadge({ status }) {
  const meta = CHECK_ANSWER_META[status];
  if (!meta) return null;
  return <Badge label={meta.label} color={meta.color} bg={meta.bg} size="sm" />;
}

export function SeverityBadge({ severity }) {
  const meta = SEVERITY_META[severity] || SEVERITY_META.normal;
  return <Badge label={`${meta.label}`} color={meta.color} bg={meta.bg} icon="pulse-outline" />;
}

export function VideoStatusBadge({ status }) {
  const meta = VC_STATUS_META[status] || VC_STATUS_META.not_requested;
  return <Badge label={meta.label} color={meta.color} bg={meta.bg} icon="videocam-outline" />;
}

export function OpStatusBadge({ status }) {
  const meta = OP_STATUS_META[status] || OP_STATUS_META.PENDING;
  return <Badge label={meta.label} color={meta.color} bg={meta.bg} size="sm" />;
}
