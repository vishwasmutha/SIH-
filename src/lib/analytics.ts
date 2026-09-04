import type { Alert, Camera, Complaint, Dataset, Evidence, Institute, Inspection, Inspector } from "./types";

export const ACTIVE_STATUSES = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE"];

export interface Kpis {
  totalInstitutes: number;
  totalBeneficiaries: number;
  beneficiariesObserved: number;
  activeInspections: number;
  liveCctvFeeds: number;
  totalCctvFeeds: number;
  highRiskInstitutes: number;
  criticalInstitutes: number;
  openAlerts: number;
  criticalAlerts: number;
  inspectionsOverdue: number;
  fundsMonitoredCr: number;
  fundsUtilizedCr: number;
  inspectorsOnline: number;
  evidenceItems: number;
  avgGroundTruth: number;
  avgOutcome: number;
  attendanceMismatch: number;
  openComplaints: number;
}

export function computeKpis(d: Dataset): Kpis {
  const institutes = d.institutes;
  return {
    totalInstitutes: institutes.length,
    totalBeneficiaries: institutes.reduce((s, i) => s + i.beneficiariesClaimed, 0),
    beneficiariesObserved: institutes.reduce((s, i) => s + i.beneficiariesObserved, 0),
    activeInspections: d.inspections.filter((i) => ACTIVE_STATUSES.includes(i.status)).length,
    liveCctvFeeds: d.cameras.filter((c) => c.online).length,
    totalCctvFeeds: d.cameras.length,
    highRiskInstitutes: institutes.filter((i) => i.riskScore >= 61).length,
    criticalInstitutes: institutes.filter((i) => i.riskScore >= 81).length,
    openAlerts: d.alerts.filter((a) => a.status === "OPEN").length,
    criticalAlerts: d.alerts.filter((a) => a.severity === "CRITICAL" && a.status !== "REVIEWED").length,
    inspectionsOverdue: institutes.filter((i) => i.lastInspectionDaysAgo > 90).length,
    fundsMonitoredCr: Math.round((institutes.reduce((s, i) => s + i.fundAllocatedLakh, 0) / 100) * 10) / 10,
    fundsUtilizedCr: Math.round((institutes.reduce((s, i) => s + i.fundUtilizedLakh, 0) / 100) * 10) / 10,
    inspectorsOnline: d.inspectors.filter((i) => i.status === "ONLINE" || i.status === "ON_INSPECTION").length,
    evidenceItems: d.evidence.length,
    avgGroundTruth: Math.round(institutes.reduce((s, i) => s + i.groundTruthScore, 0) / Math.max(1, institutes.length)),
    avgOutcome: Math.round(institutes.reduce((s, i) => s + i.outcomeScore, 0) / Math.max(1, institutes.length)),
    attendanceMismatch: institutes.filter((i) => i.attendanceReported - i.attendanceCctv > i.attendanceReported * 0.3).length,
    openComplaints: d.complaints.filter((c) => c.status !== "RESOLVED").length,
  };
}

export interface StateRollup {
  code: string;
  name: string;
  region: string;
  lat: number;
  lng: number;
  institutes: number;
  activeInspections: number;
  highRisk: number;
  critical: number;
  cctvTotal: number;
  cctvOnline: number;
  overdue: number;
  beneficiaries: number;
  fundsCr: number;
  avgRisk: number;
  avgGroundTruth: number;
  complaints: number;
  satisfaction: number;
  evidence: number;
}

export function stateRollups(d: Dataset): StateRollup[] {
  return d.states.map((s) => {
    const inst = d.institutes.filter((i) => i.stateCode === s.code);
    const cams = d.cameras.filter((c) => inst.some((i) => i.id === c.instituteId));
    const al = d.alerts.filter((a) => inst.some((i) => i.id === a.instituteId));
    const ben = d.beneficiaries.filter((b) => inst.some((i) => i.id === b.instituteId));
    const complaints = d.complaints.filter((c) => inst.some((i) => i.id === c.instituteId));
    return {
      code: s.code, name: s.name, region: s.region, lat: s.lat, lng: s.lng,
      institutes: inst.length,
      activeInspections: d.inspections.filter((i) => inst.some((x) => x.id === i.instituteId) && ACTIVE_STATUSES.includes(i.status)).length,
      highRisk: inst.filter((i) => i.riskScore >= 61).length,
      critical: inst.filter((i) => i.riskScore >= 81).length,
      cctvTotal: cams.length, cctvOnline: cams.filter((c) => c.online).length,
      overdue: inst.filter((i) => i.lastInspectionDaysAgo > 90).length,
      beneficiaries: inst.reduce((sum, i) => sum + i.beneficiariesClaimed, 0),
      fundsCr: Math.round((inst.reduce((sum, i) => sum + i.fundAllocatedLakh, 0) / 100) * 10) / 10,
      avgRisk: Math.round(inst.reduce((sum, i) => sum + i.riskScore, 0) / Math.max(1, inst.length)),
      avgGroundTruth: Math.round(inst.reduce((sum, i) => sum + i.groundTruthScore, 0) / Math.max(1, inst.length)),
      complaints: complaints.length,
      satisfaction: Math.round(ben.reduce((sum, b) => sum + b.satisfactionPct, 0) / Math.max(1, ben.length)),
      evidence: al.length,
    };
  }).sort((a, b) => b.institutes - a.institutes);
}

export function riskDistribution(institutes: Institute[]) {
  return [
    { level: "LOW", label: "Low (0–30)", count: institutes.filter((i) => i.riskScore <= 30).length, color: "#059669" },
    { level: "MODERATE", label: "Moderate (31–60)", count: institutes.filter((i) => i.riskScore > 30 && i.riskScore <= 60).length, color: "#D97706" },
    { level: "HIGH", label: "High (61–80)", count: institutes.filter((i) => i.riskScore > 60 && i.riskScore <= 80).length, color: "#EA580C" },
    { level: "CRITICAL", label: "Critical (81–100)", count: institutes.filter((i) => i.riskScore > 80).length, color: "#DC2626" },
  ];
}

export function inspectionStatusBreakdown(inspections: Inspection[]) {
  const order = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE", "REPORT_SUBMITTED", "CLOSED"];
  return order.map((s) => ({ status: s, count: inspections.filter((i) => i.status === s).length }));
}

export function monthlyInspectionActivity(inspections: Inspection[]) {
  const months: { key: string; label: string; completed: number; active: number; random: number; ai: number }[] = [];
  const base = new Date("2026-02-18T00:00:00Z");
  for (let i = 9; i >= 0; i -= 1) {
    const d = new Date(base.getFullYear(), base.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const label = d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
    const rows = inspections.filter((x) => x.assignedAt.slice(0, 7) === key);
    months.push({
      key, label,
      completed: rows.filter((x) => x.status === "CLOSED" || x.status === "REPORT_SUBMITTED").length,
      active: rows.filter((x) => ACTIVE_STATUSES.includes(x.status)).length,
      random: rows.filter((x) => x.mode === "RANDOM").length,
      ai: rows.filter((x) => x.mode === "AI_PRIORITY").length,
    });
  }
  return months;
}

export function cctvHealth(cameras: Camera[]) {
  return {
    total: cameras.length,
    online: cameras.filter((c) => c.online).length,
    offline: cameras.filter((c) => !c.online).length,
    degraded: cameras.filter((c) => c.streamStatus === "DEGRADED").length,
    aiActive: cameras.filter((c) => c.aiVision === "ACTIVE").length,
    avgUptime: Math.round((cameras.reduce((s, c) => s + (c.online ? 99.2 : 72.4), 0) / Math.max(1, cameras.length)) * 10) / 10,
    mismatches: cameras.filter((c) => c.anomaly === "ATTENDANCE_MISMATCH").length,
    empty: cameras.filter((c) => c.anomaly === "EMPTY_DURING_OPERATING_HOURS").length,
    overcapacity: cameras.filter((c) => c.anomaly === "OVERCAPACITY").length,
  };
}

export function fundSummary(d: Dataset) {
  const allocated = d.institutes.reduce((s, i) => s + i.fundAllocatedLakh, 0);
  const released = d.institutes.reduce((s, i) => s + i.fundReleasedLakh, 0);
  const utilized = d.institutes.reduce((s, i) => s + i.fundUtilizedLakh, 0);
  return {
    allocatedCr: Math.round((allocated / 100) * 10) / 10,
    releasedCr: Math.round((released / 100) * 10) / 10,
    utilizedCr: Math.round((utilized / 100) * 10) / 10,
    utilizationPct: Math.round((utilized / Math.max(1, allocated)) * 1000) / 10,
    flagged: d.funds.filter((f) => f.flagged).length,
    schemeSplit: Object.entries(
      d.institutes.reduce<Record<string, number>>((acc, i) => {
        acc[i.scheme] = (acc[i.scheme] ?? 0) + i.fundAllocatedLakh;
        return acc;
      }, {}),
    ).map(([scheme, lakh]) => ({ scheme, value: Math.round((lakh / 100) * 10) / 10 })).sort((a, b) => b.value - a.value),
  };
}

export function beneficiarySummary(d: Dataset) {
  const b = d.beneficiaries;
  const registered = b.reduce((s, x) => s + x.registered, 0);
  const served = b.reduce((s, x) => s + x.served, 0);
  return {
    registered, served,
    reachPct: Math.round((served / Math.max(1, registered)) * 1000) / 10,
    avgAttendancePct: Math.round(b.reduce((s, x) => s + x.avgAttendancePct, 0) / Math.max(1, b.length)),
    satisfaction: Math.round(b.reduce((s, x) => s + x.satisfactionPct, 0) / Math.max(1, b.length)),
    feedbackResponse: Math.round(b.reduce((s, x) => s + x.feedbackResponsePct, 0) / Math.max(1, b.length)),
    serviceReceived: Math.round(b.reduce((s, x) => s + x.serviceReceivedPct, 0) / Math.max(1, b.length)),
    complaints: d.complaints.length,
    unresolved: d.complaints.filter((c) => c.status !== "RESOLVED").length,
  };
}

export function complaintAnalytics(complaints: Complaint[]) {
  const open = complaints.filter((c) => c.status === "OPEN").length;
  const resolved = complaints.filter((c) => c.status === "RESOLVED").length;
  const withDays = complaints.filter((c) => c.resolvedInDays !== null) as (Complaint & { resolvedInDays: number })[];
  return {
    total: complaints.length, open,
    inProgress: complaints.filter((c) => c.status === "IN_PROGRESS").length,
    resolved, critical: complaints.filter((c) => c.severity === "CRITICAL").length,
    avgResolutionDays: Math.round(withDays.reduce((s, c) => s + c.resolvedInDays, 0) / Math.max(1, withDays.length) * 10) / 10,
    byCategory: Object.entries(complaints.reduce<Record<string, number>>((acc, c) => {
      acc[c.category] = (acc[c.category] ?? 0) + 1; return acc;
    }, {})).map(([category, count]) => ({ category, count })).sort((a, b) => b.count - a.count).slice(0, 8),
    trend: [6, 5, 4, 3, 2, 1, 0].map((back) => {
      const d = new Date(2026, 1 - back, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      return {
        label: d.toLocaleDateString("en-IN", { month: "short" }),
        count: complaints.filter((c) => c.receivedAt.slice(0, 7) === key).length,
      };
    }),
  };
}

export interface Recommendation {
  institute: Institute;
  reasons: { label: string; severity: "HIGH" | "MEDIUM" | "LOW" }[];
  recommendation: string;
  priorityScore: number;
}

export function recommendedInspections(d: Dataset, limit = 10): Recommendation[] {
  const activeByInstitute = new Set(d.inspections.filter((i) => ACTIVE_STATUSES.includes(i.status)).map((i) => i.instituteId));
  return d.institutes
    .filter((i) => !activeByInstitute.has(i.id))
    .map((i) => {
      const reasons = i.riskFactors.map((f) => ({ label: f.label, severity: f.severity }));
      const priority = i.riskScore + (i.lastInspectionDaysAgo > 120 ? 8 : 0) + (i.complaintTrendPct > 30 ? 5 : 0);
      return {
        institute: i, reasons,
        recommendation: i.riskScore > 80 ? "SURPRISE INSPECTION" : i.riskScore > 60 ? "PRIORITY INSPECTION" : "SCHEDULE INSPECTION",
        priorityScore: priority,
      };
    })
    .sort((a, b) => b.priorityScore - a.priorityScore)
    .slice(0, limit);
}

export interface AnomalyItem {
  id: string;
  kind: string;
  label: string;
  institute: Institute;
  severity: "CRITICAL" | "HIGH" | "MEDIUM" | "LOW";
  detail: string;
  evidence: string;
  confidence: number;
  detectedAt: string;
  riskImpact: number;
  recommendation: string;
}

const ANOMALY_LABELS: Record<string, { label: string; severity: AnomalyItem["severity"]; recommendation: string }> = {
  CAMERA_OFFLINE: { label: "CCTV offline", severity: "HIGH", recommendation: "Escalate restoration with institute" },
  OVERCAPACITY: { label: "Crowding detected", severity: "MEDIUM", recommendation: "Verify sanctioned capacity compliance" },
  EMPTY_DURING_OPERATING_HOURS: { label: "Empty area during operating hours", severity: "HIGH", recommendation: "Confirm operating status with district officer" },
  ATTENDANCE_MISMATCH: { label: "Attendance mismatch", severity: "CRITICAL", recommendation: "Surprise inspection recommended" },
};

export function anomalyFeed(d: Dataset, limit = 60): AnomalyItem[] {
  const items: AnomalyItem[] = [];
  d.cameras.forEach((c) => {
    const inst = d.institutes.find((i) => i.id === c.instituteId);
    if (!inst || !c.anomaly) return;
    const meta = ANOMALY_LABELS[c.anomaly];
    if (!meta) return;
    items.push({
      id: `ANM-${c.id}`, kind: c.anomaly, label: meta.label, institute: inst, severity: meta.severity,
      detail: c.anomaly === "ATTENDANCE_MISMATCH"
        ? `Observed occupancy ${c.headcount} against reported attendance ${c.reportedAttendance} on ${c.label} (${c.zone.replace(/_/g, " ").toLowerCase()}).`
        : c.anomaly === "CAMERA_OFFLINE" ? `${c.label} offline for ${c.lastOnlineMinutesAgo} minutes; last frame ${c.lastFrameSecondsAgo}s ago.`
        : c.anomaly === "OVERCAPACITY" ? `${c.headcount} persons detected against zone capacity ${c.capacity}.`
        : `Zero occupancy recorded on ${c.label} during scheduled operating hours.`,
      evidence: `${c.id} · AI vision ${c.aiVision} · confidence ${c.detectionConfidence}`,
      confidence: c.detectionConfidence, detectedAt: new Date(Date.now() - c.lastFrameSecondsAgo * 1000).toISOString(),
      riskImpact: c.anomaly === "ATTENDANCE_MISMATCH" ? 18 : c.anomaly === "CAMERA_OFFLINE" ? 12 : 8,
      recommendation: meta.recommendation,
    });
  });
  d.institutes.forEach((i) => {
    if (i.fundUtilizedLakh / Math.max(1, i.fundAllocatedLakh) > 0.97 && i.groundTruthScore < 55) {
      items.push({
        id: `ANM-FUND-${i.id}`, kind: "FUND_ANOMALY", label: "Fund utilisation anomaly", institute: i, severity: "HIGH",
        detail: `Utilisation ${Math.round((i.fundUtilizedLakh / i.fundAllocatedLakh) * 100)}% of allocation while ground-truth score is ${i.groundTruthScore}/100.`,
        evidence: `FND-${i.id.replace("INS-", "")} · PFMS reconciliation`, confidence: 0.88,
        detectedAt: new Date(Date.now() - 86400000 * 3).toISOString(), riskImpact: 11,
        recommendation: "Desk audit followed by field inspection",
      });
    }
    if (i.complaintTrendPct > 45 && i.complaintCount > 8) {
      items.push({
        id: `ANM-CMP-${i.id}`, kind: "COMPLAINT_SPIKE", label: "Complaint spike", institute: i, severity: "MEDIUM",
        detail: `Complaint volume up ${i.complaintTrendPct}% month-on-month with ${i.complaintCount} recorded items.`,
        evidence: `CPMIS aggregation · ${i.districtName}`, confidence: 0.81,
        detectedAt: new Date(Date.now() - 86400000 * 2).toISOString(), riskImpact: 9,
        recommendation: "Review institute and schedule inspection",
      });
    }
  });
  const order: Record<AnomalyItem["severity"], number> = { CRITICAL: 0, HIGH: 1, MEDIUM: 2, LOW: 3 };
  return items.sort((a, b) => order[a.severity] - order[b.severity] || b.institute.riskScore - a.institute.riskScore).slice(0, limit);
}

export function crossSourceComparison(i: Institute) {
  return [
    { source: "Institution report", value: i.beneficiariesClaimed, color: "#1E3A8A" },
    { source: "Attendance record", value: i.attendanceReported, color: "#2563EB" },
    { source: "CCTV observation", value: i.attendanceCctv, color: "#0EA5E9" },
    { source: "Inspector evidence", value: i.attendanceInspector, color: "#0F766E" },
    { source: "Beneficiary confirmations", value: i.beneficiaryConfirmations, color: "#7C3AED" },
  ];
}

export function inspectorIntegrity(d: Dataset) {
  return d.inspectors
    .map((i) => ({
      inspector: i,
      repeatAssignments: d.inspections.filter((x) => x.inspectorId === i.id && x.instituteId === (d.inspections.find((y) => y.inspectorId === i.id)?.instituteId ?? "")).length,
    }))
    .sort((a, b) => a.inspector.integrityScore - b.inspector.integrityScore);
}

export function filterInstitutes(d: Dataset, f: {
  state?: string; district?: string; scheme?: string; risk?: string; search?: string;
  cctv?: string; fundMinLakh?: number; fundMaxLakh?: number; inspection?: string; complaint?: string;
}): Institute[] {
  return d.institutes.filter((i) => {
    if (f.state && f.state !== "ALL" && i.stateCode !== f.state) return false;
    if (f.district && f.district !== "ALL" && i.districtCode !== f.district) return false;
    if (f.scheme && f.scheme !== "ALL" && i.scheme !== f.scheme) return false;
    if (f.risk && f.risk !== "ALL" && i.riskLevel !== f.risk) return false;
    if (f.cctv === "OFFLINE" && i.cctvOnline === i.cctvCameras) return false;
    if (f.cctv === "ONLINE" && i.cctvOnline === 0) return false;
    if (f.inspection === "OVERDUE" && i.lastInspectionDaysAgo <= 90) return false;
    if (f.fundMinLakh !== undefined && i.fundAllocatedLakh < f.fundMinLakh) return false;
    if (f.fundMaxLakh !== undefined && i.fundAllocatedLakh > f.fundMaxLakh) return false;
    if (f.complaint === "HIGH" && i.complaintCount < 10) return false;
    if (f.search) {
      const q = f.search.toLowerCase();
      if (![i.name, i.id, i.districtName, i.stateName, i.scheme, i.type].join(" ").toLowerCase().includes(q)) return false;
    }
    return true;
  });
}

export function globalSearch(d: Dataset, q: string) {
  const term = q.trim().toLowerCase();
  if (!term) return { institutes: [] as Institute[], inspections: [] as Inspection[], inspectors: [] as Inspector[], evidence: [] as Evidence[], alerts: [] as Alert[] };
  const match = (...fields: string[]) => fields.join(" ").toLowerCase().includes(term);
  return {
    institutes: d.institutes.filter((i) => match(i.name, i.id, i.districtName, i.stateName, i.scheme)).slice(0, 6),
    inspections: d.inspections.filter((i) => match(i.id, i.instituteName, i.inspectorName)).slice(0, 5),
    inspectors: d.inspectors.filter((i) => match(i.name, i.id)).slice(0, 5),
    evidence: d.evidence.filter((e) => match(e.id, e.inspectionId, e.inspectorId)).slice(0, 5),
    alerts: d.alerts.filter((a) => match(a.title, a.instituteName, a.id)).slice(0, 5),
  };
}
