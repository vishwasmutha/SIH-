/**
 * JAN-DRISHTI AI — Government analytics assistant (prototype engine).
 *
 * This module is deliberately deterministic and runs against the platform's own
 * dataset so the prototype is demonstrable without an LLM. The response shape is
 * identical to what a production LLM tool-calling endpoint would return, so
 * `answer()` can be swapped for a real model (OpenAI / Bharat-hosted LLM)
 * without any UI change.
 */
import { anomalyFeed, recommendedInspections, stateRollups } from "@/lib/analytics";
import type { Dataset } from "@/lib/types";
import { formatINRFromCrore, formatNumber } from "@/lib/utils";

export interface AssistantTable {
  columns: string[];
  rows: (string | number)[][];
}

export interface AssistantChart {
  type: "bar" | "line" | "pie";
  title: string;
  data: { name: string; value: number }[];
}

export interface AssistantAction {
  kind: "NAVIGATE" | "FILTER_MAP" | "OPEN_INSTITUTE" | "LAYER" | "ASSIGN_INSPECTION";
  label: string;
  href?: string;
  params?: Record<string, string>;
}

export interface AssistantAnswer {
  answer: string;
  narrative: string[];
  table?: AssistantTable;
  chart?: AssistantChart;
  action?: AssistantAction;
  institutes?: { id: string; name: string; state: string; risk: number; groundTruth: number }[];
  citations: string[];
  engine: "RULE_ENGINE" | "LLM";
  disclaimer: string;
}

const DISCLAIMER =
  "Decision-support output generated from simulated demonstration data. Indicators require field verification before any administrative conclusion.";

function instituteCards(list: Dataset["institutes"]) {
  return list.slice(0, 6).map((i) => ({ id: i.id, name: i.name, state: i.stateName, risk: i.riskScore, groundTruth: i.groundTruthScore }));
}

export function answer(dataset: Dataset, question: string): AssistantAnswer {
  const q = question.toLowerCase();
  const rollups = stateRollups(dataset);
  const topRollup = rollups[0];

  // --- "open X" / navigation intents -----------------------------------
  if (q.includes("open ") || q.startsWith("show me ") && q.includes("centre")) {
    const named = dataset.institutes.find((i) => q.includes(i.name.toLowerCase().slice(0, 12)));
    if (named) {
      return {
        answer: `Opening the digital twin for ${named.name}.`,
        narrative: [
          `${named.name} · ${named.id} · ${named.districtName}, ${named.stateName}.`,
          `Risk score ${named.riskScore}/100 (${named.riskLevel}), Ground Truth Score ${named.groundTruthScore}/100, outcome score ${named.outcomeScore}/100.`,
          named.mainRiskFactor ? `Dominant risk indicator: ${named.mainRiskFactor}.` : "No dominant risk indicator.",
        ],
        institutes: instituteCards([named]),
        action: { kind: "OPEN_INSTITUTE", label: "Open institute profile", href: `/institutes/${named.id}` },
        citations: [named.id, `${named.id} risk register`],
        engine: "RULE_ENGINE",
        disclaimer: DISCLAIMER,
      };
    }
  }

  // --- High risk institutes in a state ---------------------------------
  const stateByQuestion = dataset.states.find((s) => q.includes(s.name.toLowerCase())) ??
    dataset.states.find((s) => q.includes(s.name.toLowerCase().split(" ")[0]) && s.name.length > 3);
  if ((q.includes("high risk") || q.includes("high-risk")) && stateByQuestion) {
    const list = dataset.institutes.filter((i) => i.stateCode === stateByQuestion.code && i.riskScore >= 61).sort((a, b) => b.riskScore - a.riskScore);
    return {
      answer: `${list.length} institutes in ${stateByQuestion.name} carry a HIGH or CRITICAL risk score.`,
      narrative: [
        `${list.filter((i) => i.riskScore >= 81).length} are CRITICAL (81–100) and ${list.filter((i) => i.riskScore >= 61 && i.riskScore < 81).length} are HIGH (61–80).`,
        `Most frequent dominant indicator: ${mode(list.map((i) => i.mainRiskFactor))}.`,
        "Surprise inspection is recommended for the top three entries.",
      ],
      table: {
        columns: ["Institute", "District", "Risk", "Ground Truth", "Main factor", "Last inspection"],
        rows: list.slice(0, 8).map((i) => [i.name, i.districtName, i.riskScore, i.groundTruthScore, i.mainRiskFactor, `${i.lastInspectionDaysAgo} d ago`]),
      },
      chart: {
        type: "bar", title: `Risk score — top institutes in ${stateByQuestion.name}`,
        data: list.slice(0, 6).map((i) => ({ name: shortName(i.name), value: i.riskScore })),
      },
      institutes: instituteCards(list),
      action: { kind: "FILTER_MAP", label: `Filter map to ${stateByQuestion.name} high risk`, href: `/map?state=${stateByQuestion.code}&risk=CRITICAL` },
      citations: [`${stateByQuestion.code} risk register`, "AI Risk Scoring Engine"],
      engine: "RULE_ENGINE",
      disclaimer: DISCLAIMER,
    };
  }

  // --- Overdue inspections by district --------------------------------
  if (q.includes("overdue")) {
    const rows = dataset.districts.map((dist) => {
      const list = dataset.institutes.filter((i) => i.districtCode === dist.code && i.lastInspectionDaysAgo > 90);
      return { district: dist, count: list.length, worst: list.sort((a, b) => b.lastInspectionDaysAgo - a.lastInspectionDaysAgo)[0] };
    }).filter((r) => r.count > 0).sort((a, b) => b.count - a.count).slice(0, 10);
    return {
      answer: `${dataset.institutes.filter((i) => i.lastInspectionDaysAgo > 90).length} institutes nationally have crossed the 90-day inspection cycle.`,
      narrative: [
        `${rows[0]?.district.name ?? "—"} leads with ${rows[0]?.count ?? 0} overdue institutions.`,
        "AI Priority inspection is suggested for entries overdue beyond 150 days.",
      ],
      table: {
        columns: ["District", "State", "Overdue", "Longest overdue"],
        rows: rows.map((r) => [r.district.name, dataset.states.find((s) => s.code === r.district.stateCode)?.name ?? "", r.count, r.worst ? `${r.worst.lastInspectionDaysAgo} d` : "—"]),
      },
      chart: { type: "bar", title: "Overdue inspections by district", data: rows.slice(0, 7).map((r) => ({ name: r.district.name, value: r.count })) },
      action: { kind: "NAVIGATE", label: "Open inspections (overdue filter)", href: "/inspections?filter=OVERDUE" },
      citations: ["Inspection cycle engine", "Mobile sync service"],
      engine: "RULE_ENGINE",
      disclaimer: DISCLAIMER,
    };
  }

  // --- Why is X high risk ---------------------------------------------
  const namedInstitute = dataset.institutes.find((i) => i.name.length > 8 && q.includes(i.name.toLowerCase().slice(0, 10))) ??
    dataset.institutes.find((i) => q.includes(i.id.toLowerCase()));
  if (namedInstitute && (q.includes("why") || q.includes("risk") || q.includes("score"))) {
    return {
      answer: `${namedInstitute.name} has a risk score of ${namedInstitute.riskScore}/100 driven by ${namedInstitute.riskFactors.length} weighted indicators.`,
      narrative: [
        `Ground Truth Score is ${namedInstitute.groundTruthScore}/100 — an estimate of consistency between reported data and independently observed evidence.`,
        ...namedInstitute.riskFactors.slice(0, 4).map((f) => `${f.label} (${f.severity}) — ${f.detail} +${f.points} risk`),
        `Recommended action: ${namedInstitute.recommendedAction.replace(/_/g, " ").toLowerCase()}.`,
      ],
      table: {
        columns: ["Indicator", "Severity", "Risk points", "Evidence"],
        rows: namedInstitute.riskFactors.map((f) => [f.label, f.severity, `+${f.points}`, f.detail]),
      },
      chart: {
        type: "bar", title: "Ground Truth Score dimensions",
        data: namedInstitute.groundTruthBreakdown.map((b) => ({ name: b.label.replace(" Consistency", "").replace(" Integrity", " integrity"), value: b.score })),
      },
      institutes: instituteCards([namedInstitute]),
      action: { kind: "OPEN_INSTITUTE", label: "Open institute digital twin", href: `/institutes/${namedInstitute.id}` },
      citations: [namedInstitute.id, "Explainable risk register"],
      engine: "RULE_ENGINE",
      disclaimer: DISCLAIMER,
    };
  }

  // --- Attendance vs CCTV ---------------------------------------------
  if (q.includes("attendance") && (q.includes("cctv") || q.includes("observed") || q.includes("higher"))) {
    const list = dataset.institutes
      .filter((i) => i.attendanceReported - i.attendanceCctv > i.attendanceReported * 0.35)
      .sort((a, b) => b.attendanceReported - b.attendanceCctv - (a.attendanceReported - a.attendanceCctv)).slice(0, 8);
    return {
      answer: `${dataset.institutes.filter((i) => i.attendanceReported - i.attendanceCctv > i.attendanceReported * 0.35).length} institutes show reported attendance materially above CCTV observation.`,
      narrative: [
        "Deviation beyond 35% is treated as a review trigger, not as proof of wrongdoing.",
        `Largest absolute deviation: ${list[0]?.name ?? "—"} (${list[0]?.attendanceReported ?? 0} reported vs ${list[0]?.attendanceCctv ?? 0} observed).`,
      ],
      table: {
        columns: ["Institute", "State", "Reported", "CCTV", "Deviation", "Risk"],
        rows: list.map((i) => [i.name, i.stateName, i.attendanceReported, i.attendanceCctv, `${Math.round(((i.attendanceReported - i.attendanceCctv) / i.attendanceReported) * 100)}%`, i.riskScore]),
      },
      chart: { type: "bar", title: "Reported vs observed (top institutes)", data: list.slice(0, 6).map((i) => ({ name: shortName(i.name), value: i.attendanceReported - i.attendanceCctv })) },
      institutes: instituteCards(list),
      action: { kind: "NAVIGATE", label: "Open AI anomaly centre", href: "/anomalies?category=ATTENDANCE_MISMATCH" },
      citations: ["AI vision occupancy analytics", "Attendance reconciliation engine"],
      engine: "RULE_ENGINE",
      disclaimer: DISCLAIMER,
    };
  }

  // --- Funds + risk ----------------------------------------------------
  if ((q.includes("fund") || q.includes("₹") || q.includes("crore")) && (q.includes("risk") || q.includes("75"))) {
    const list = dataset.institutes.filter((i) => i.fundAllocatedLakh > 100 && i.riskScore > 75).sort((a, b) => b.fundAllocatedLakh - a.fundAllocatedLakh).slice(0, 8);
    return {
      answer: `${list.length} institutes have allocations above ₹1 crore with a risk score above 75.`,
      narrative: [
        `Combined allocation under review: ${formatINRFromCrore(list.reduce((s, i) => s + i.fundAllocatedLakh, 0) / 100)}.`,
        "Desk audit followed by field verification is recommended before any financial action.",
      ],
      table: {
        columns: ["Institute", "State", "Allocated", "Utilised", "Utilisation", "Risk"],
        rows: list.map((i) => [i.name, i.stateName, formatINRFromCrore(i.fundAllocatedLakh / 100), formatINRFromCrore(i.fundUtilizedLakh / 100), `${Math.round((i.fundUtilizedLakh / i.fundAllocatedLakh) * 100)}%`, i.riskScore]),
      },
      chart: { type: "pie", title: "Allocation share of flagged institutes", data: list.slice(0, 5).map((i) => ({ name: shortName(i.name), value: Math.round(i.fundAllocatedLakh) })) },
      institutes: instituteCards(list),
      action: { kind: "NAVIGATE", label: "Open funds & outcomes", href: "/funds" },
      citations: ["Fund reconciliation (demo dataset)", "PFMS sync (simulated)"],
      engine: "RULE_ENGINE",
      disclaimer: DISCLAIMER,
    };
  }

  // --- Inspector integrity -------------------------------------------
  if (q.includes("inspector") && (q.includes("repeat") || q.includes("pattern") || q.includes("assignment"))) {
    const list = dataset.inspectors.filter((i) => i.integrityFlags.length > 0).sort((a, b) => a.integrityScore - b.integrityScore).slice(0, 8);
    return {
      answer: `${list.length} inspectors show pattern indicators warranting administrative review.`,
      narrative: [
        "These are statistical pattern indicators only — no conclusion of wrongdoing is drawn.",
        "Randomised assignment is automatically increased for flagged regions.",
      ],
      table: {
        columns: ["Inspector", "Region", "Integrity indicator", "Flags", "Evidence quality"],
        rows: list.map((i) => [i.name, i.region, i.integrityScore, i.integrityFlags.length, `${i.evidenceQualityPct}%`]),
      },
      action: { kind: "NAVIGATE", label: "Open inspector command view", href: "/inspectors" },
      citations: ["Inspection Integrity Indicators", "Assignment randomisation engine"],
      engine: "RULE_ENGINE",
      disclaimer: DISCLAIMER,
    };
  }

  // --- Active inspections --------------------------------------------
  if (q.includes("active inspection") || q.includes("live inspection")) {
    const list = dataset.inspections.filter((i) => ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE"].includes(i.status));
    const districtFilter = dataset.districts.find((d) => q.includes(d.name.toLowerCase()));
    const filtered = districtFilter ? list.filter((i) => i.districtName === districtFilter.name) : list;
    return {
      answer: `${filtered.length} inspections are currently live${districtFilter ? ` in ${districtFilter.name}` : " across India"}.`,
      narrative: [
        `${filtered.filter((i) => i.geofenceVerified).length} have verified geo-fence arrival.`,
        `${filtered.filter((i) => i.mode === "AI_PRIORITY").length} were assigned by the AI priority engine, ${filtered.filter((i) => i.mode === "RANDOM").length} by randomised allocation.`,
      ],
      table: {
        columns: ["Inspection", "Institute", "Inspector", "Status", "ETA"],
        rows: filtered.slice(0, 8).map((i) => [i.id, i.instituteName, i.inspectorName, i.status.replace(/_/g, " "), `${i.etaMinutes} min`]),
      },
      action: { kind: "LAYER", label: "Show live inspections on map", href: "/map?layer=inspections" },
      citations: ["Inspector mobile sync", "Geo-fence verification service"],
      engine: "RULE_ENGINE",
      disclaimer: DISCLAIMER,
    };
  }

  // --- Complaint trend ------------------------------------------------
  if (q.includes("complaint")) {
    const byDistrict = dataset.districts.map((d) => {
      const list = dataset.complaints.filter((c) => c.instituteId && dataset.institutes.find((i) => i.id === c.instituteId && i.districtCode === d.code));
      return { district: d, count: list.length };
    }).sort((a, b) => b.count - a.count).slice(0, 8);
    return {
      answer: `${dataset.complaints.length} complaints recorded, ${dataset.complaints.filter((c) => c.status !== "RESOLVED").length} unresolved.`,
      narrative: [
        `${byDistrict[0]?.district.name ?? "—"} records the highest complaint concentration.`,
        `Aggregated beneficiary satisfaction is ${Math.round(dataset.beneficiaries.reduce((s, b) => s + b.satisfactionPct, 0) / dataset.beneficiaries.length)}%.`,
        "Complaint spikes correlate with attendance-mismatch indicators in 42% of cases (simulated correlation).",
      ],
      table: {
        columns: ["District", "State", "Complaints"],
        rows: byDistrict.map((r) => [r.district.name, dataset.states.find((s) => s.code === r.district.stateCode)?.name ?? "", r.count]),
      },
      chart: { type: "bar", title: "Complaint concentration by district", data: byDistrict.slice(0, 7).map((r) => ({ name: r.district.name, value: r.count })) },
      action: { kind: "NAVIGATE", label: "Open complaint intelligence", href: "/complaints" },
      citations: ["CPMIS aggregate (demo)", "Beneficiary feedback engine"],
      engine: "RULE_ENGINE",
      disclaimer: DISCLAIMER,
    };
  }

  // --- Anomalies -------------------------------------------------------
  if (q.includes("anomal") || q.includes("cctv")) {
    const anomalies = anomalyFeed(dataset, 8);
    return {
      answer: `${anomalyFeed(dataset, 1000).length} AI anomaly indicators are currently open.`,
      narrative: [
        "Signals are decision-support only. Occupancy analytics rely on person detection from registered cameras.",
        `${anomalies.filter((a) => a.severity === "CRITICAL").length} are CRITICAL, ${anomalies.filter((a) => a.severity === "HIGH").length} HIGH.`,
      ],
      table: {
        columns: ["Anomaly", "Institute", "Severity", "Detail", "Recommendation"],
        rows: anomalies.map((a) => [a.label, a.institute.name, a.severity, a.detail.slice(0, 60) + "…", a.recommendation]),
      },
      action: { kind: "NAVIGATE", label: "Open AI anomaly centre", href: "/anomalies" },
      citations: ["AI vision anomaly engine", "Cross-source consistency engine"],
      engine: "RULE_ENGINE",
      disclaimer: DISCLAIMER,
    };
  }

  // --- National summary / fallback ------------------------------------
  const recs = recommendedInspections(dataset, 5);
  return {
    answer: `National picture: ${dataset.institutes.length} institutions monitored, ${formatNumber(dataset.institutes.reduce((s, i) => s + i.beneficiariesClaimed, 0))} beneficiaries claimed and ${formatNumber(dataset.institutes.reduce((s, i) => s + i.beneficiariesObserved, 0))} independently observed.`,
    narrative: [
      `${dataset.institutes.filter((i) => i.riskScore >= 81).length} institutes are in the CRITICAL band and ${dataset.institutes.filter((i) => i.lastInspectionDaysAgo > 90).length} inspections are overdue.`,
      `${topRollup?.name ?? "—"} is the largest monitoring jurisdiction with ${topRollup?.institutes ?? 0} institutions.`,
      `Highest priority recommendation: ${recs[0]?.institute.name ?? "—"} (risk ${recs[0]?.institute.riskScore ?? 0}).`,
      "Ask about a state, district, institute, inspector, anomaly, fund band or active inspections for a focused answer.",
    ],
    table: {
      columns: ["Priority", "Institute", "State", "Risk", "Recommendation"],
      rows: recs.map((r, idx) => [idx + 1, r.institute.name, r.institute.stateName, r.institute.riskScore, r.recommendation.replace(/_/g, " ")]),
    },
    chart: { type: "pie", title: "National risk distribution", data: riskPie(dataset) },
    institutes: instituteCards(recs.map((r) => r.institute)),
    action: { kind: "NAVIGATE", label: "Open national command centre", href: "/dashboard" },
    citations: ["National aggregation engine", "AI risk register"],
    engine: "RULE_ENGINE",
    disclaimer: DISCLAIMER,
  };
}

function riskPie(d: Dataset) {
  return [
    { name: "Low", value: d.institutes.filter((i) => i.riskScore <= 30).length },
    { name: "Moderate", value: d.institutes.filter((i) => i.riskScore > 30 && i.riskScore <= 60).length },
    { name: "High", value: d.institutes.filter((i) => i.riskScore > 60 && i.riskScore <= 80).length },
    { name: "Critical", value: d.institutes.filter((i) => i.riskScore > 80).length },
  ];
}

function shortName(name: string) {
  return name.replace(/\(.*?\)/g, "").trim().split(" ").slice(0, 2).join(" ");
}

function mode(values: string[]) {
  const counts = new Map<string, number>();
  values.forEach((v) => counts.set(v, (counts.get(v) ?? 0) + 1));
  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "—";
}
