/**
 * JAN-DRISHTI — Deterministic DEMO dataset generator.
 *
 * All data produced here is SIMULATED / DEMONSTRATION data. No real government,
 * NGO or beneficiary records are used. The generator is deterministic so that the
 * seeded database, the API layer and the UI always agree across restarts.
 */
import type {
  Alert, AuditEvent, BeneficiaryStats, Camera, Complaint, Dataset, DistrictEntity, Evidence, EvidenceType,
  FundRecord, GroundTruthBreakdownItem, Inspection, Inspector, Institute, Notification, RiskFactor,
  StateEntity, SystemService,
} from "@/lib/types";
import { clamp, hashString, intBetween, mulberry32, pick, riskLevelOf } from "@/lib/utils";

const NOW = new Date("2026-02-18T10:30:00Z").getTime();

interface StateSeed {
  code: string; name: string; region: StateEntity["region"]; lat: number; lng: number; weight: number;
  d: [string, number, number][];
}

export const STATE_SEEDS: StateSeed[] = [
  { code: "UP", name: "Uttar Pradesh", region: "NORTH", lat: 26.85, lng: 80.95, weight: 26, d: [["Lucknow", 26.85, 80.95], ["Kanpur Nagar", 26.45, 80.33], ["Varanasi", 25.32, 82.97], ["Prayagraj", 25.44, 81.85], ["Gautam Buddha Nagar", 28.54, 77.39], ["Gorakhpur", 26.76, 83.37], ["Agra", 27.18, 78.01]] },
  { code: "MH", name: "Maharashtra", region: "WEST", lat: 19.75, lng: 75.71, weight: 24, d: [["Mumbai Suburban", 19.05, 72.85], ["Pune", 18.52, 73.86], ["Nagpur", 21.15, 79.09], ["Nashik", 20.0, 73.79], ["Chhatrapati Sambhajinagar", 19.88, 75.34], ["Thane", 19.22, 72.98]] },
  { code: "BR", name: "Bihar", region: "EAST", lat: 25.1, lng: 85.31, weight: 18, d: [["Patna", 25.59, 85.14], ["Gaya", 24.79, 85.0], ["Muzaffarpur", 26.12, 85.36], ["Bhagalpur", 25.24, 86.98], ["Darbhanga", 26.15, 85.9]] },
  { code: "WB", name: "West Bengal", region: "EAST", lat: 22.99, lng: 87.86, weight: 18, d: [["Kolkata", 22.57, 88.36], ["North 24 Parganas", 22.62, 88.75], ["Howrah", 22.6, 88.26], ["Jalpaiguri", 26.52, 88.73], ["Purba Medinipur", 22.4, 87.9]] },
  { code: "MP", name: "Madhya Pradesh", region: "CENTRAL", lat: 22.97, lng: 78.66, weight: 17, d: [["Bhopal", 23.26, 77.41], ["Indore", 22.72, 75.86], ["Jabalpur", 23.18, 79.99], ["Gwalior", 26.22, 78.18], ["Sagar", 23.84, 78.74]] },
  { code: "RJ", name: "Rajasthan", region: "NORTH", lat: 27.02, lng: 74.22, weight: 16, d: [["Jaipur", 26.91, 75.79], ["Jodhpur", 26.24, 73.02], ["Udaipur", 24.59, 73.71], ["Kota", 25.21, 75.86], ["Bikaner", 28.02, 73.31]] },
  { code: "TN", name: "Tamil Nadu", region: "SOUTH", lat: 11.13, lng: 78.66, weight: 16, d: [["Chennai", 13.08, 80.27], ["Coimbatore", 11.02, 76.96], ["Madurai", 9.93, 78.12], ["Tiruchirappalli", 10.79, 78.7], ["Salem", 11.66, 78.15]] },
  { code: "KA", name: "Karnataka", region: "SOUTH", lat: 15.32, lng: 75.71, weight: 16, d: [["Bengaluru Urban", 12.97, 77.59], ["Mysuru", 12.3, 76.64], ["Belagavi", 15.85, 74.5], ["Kalaburagi", 17.33, 76.83], ["Dakshina Kannada", 12.91, 74.86], ["Hubballi-Dharwad", 15.36, 75.12]] },
  { code: "AP", name: "Andhra Pradesh", region: "SOUTH", lat: 15.91, lng: 79.74, weight: 13, d: [["Krishna", 16.5, 80.7], ["Guntur", 16.31, 80.44], ["Chittoor", 13.33, 79.11], ["Visakhapatnam", 17.69, 83.22], ["Anantapur", 14.68, 77.6]] },
  { code: "GJ", name: "Gujarat", region: "WEST", lat: 22.26, lng: 71.19, weight: 14, d: [["Ahmedabad", 23.02, 72.57], ["Surat", 21.17, 72.83], ["Vadodara", 22.31, 73.18], ["Rajkot", 22.3, 70.8], ["Kutch", 23.73, 69.86]] },
  { code: "TG", name: "Telangana", region: "SOUTH", lat: 18.11, lng: 79.02, weight: 11, d: [["Hyderabad", 17.39, 78.49], ["Rangareddy", 17.3, 78.3], ["Warangal", 17.97, 79.59], ["Nalgonda", 17.05, 79.27]] },
  { code: "OD", name: "Odisha", region: "EAST", lat: 20.95, lng: 85.1, weight: 11, d: [["Khordha", 20.25, 85.6], ["Cuttack", 20.46, 85.88], ["Ganjam", 19.6, 84.7], ["Sambalpur", 21.47, 83.97]] },
  { code: "KL", name: "Kerala", region: "SOUTH", lat: 10.85, lng: 76.27, weight: 11, d: [["Thiruvananthapuram", 8.52, 76.94], ["Ernakulam", 9.98, 76.3], ["Kozhikode", 11.26, 75.78], ["Thrissur", 10.53, 76.21]] },
  { code: "PB", name: "Punjab", region: "NORTH", lat: 31.15, lng: 75.34, weight: 9, d: [["Ludhiana", 30.9, 75.86], ["Amritsar", 31.63, 74.87], ["Jalandhar", 31.33, 75.58], ["Patiala", 30.34, 76.38]] },
  { code: "HR", name: "Haryana", region: "NORTH", lat: 29.06, lng: 76.09, weight: 9, d: [["Gurugram", 28.46, 77.03], ["Faridabad", 28.41, 77.32], ["Hisar", 29.15, 75.72], ["Karnal", 29.69, 76.99]] },
  { code: "DL", name: "Delhi (NCT)", region: "UT", lat: 28.61, lng: 77.21, weight: 11, d: [["New Delhi", 28.61, 77.21], ["South West Delhi", 28.55, 77.05], ["North East Delhi", 28.7, 77.25]] },
  { code: "AS", name: "Assam", region: "NORTHEAST", lat: 26.2, lng: 92.94, weight: 8, d: [["Kamrup Metropolitan", 26.14, 91.73], ["Dibrugarh", 27.47, 94.91], ["Cachar", 24.82, 92.79], ["Jorhat", 26.75, 94.22]] },
  { code: "JH", name: "Jharkhand", region: "EAST", lat: 23.61, lng: 85.28, weight: 7, d: [["Ranchi", 23.34, 85.31], ["Dhanbad", 23.8, 86.43], ["East Singhbhum", 22.8, 86.2]] },
  { code: "CG", name: "Chhattisgarh", region: "CENTRAL", lat: 21.28, lng: 81.87, weight: 6, d: [["Raipur", 21.25, 81.63], ["Bilaspur", 22.08, 82.15], ["Durg", 21.19, 81.28]] },
  { code: "UK", name: "Uttarakhand", region: "NORTH", lat: 30.07, lng: 79.02, weight: 5, d: [["Dehradun", 30.32, 78.03], ["Haridwar", 29.95, 78.16], ["Udham Singh Nagar", 28.97, 79.4]] },
  { code: "HP", name: "Himachal Pradesh", region: "NORTH", lat: 31.1, lng: 77.17, weight: 4, d: [["Shimla", 31.1, 77.17], ["Kangra", 32.1, 76.27], ["Mandi", 31.71, 76.93]] },
  { code: "JK", name: "Jammu & Kashmir", region: "NORTH", lat: 33.78, lng: 76.58, weight: 4, d: [["Srinagar", 34.08, 74.8], ["Jammu", 32.73, 74.86], ["Baramulla", 34.2, 74.34]] },
  { code: "GA", name: "Goa", region: "WEST", lat: 15.3, lng: 74.12, weight: 3, d: [["North Goa", 15.55, 73.9], ["South Goa", 15.2, 74.02]] },
  { code: "TR", name: "Tripura", region: "NORTHEAST", lat: 23.94, lng: 91.99, weight: 3, d: [["West Tripura", 23.83, 91.28], ["Dhalai", 23.92, 91.9]] },
  { code: "ML", name: "Meghalaya", region: "NORTHEAST", lat: 25.47, lng: 91.37, weight: 3, d: [["East Khasi Hills", 25.57, 91.88], ["North Garo Hills", 25.6, 90.4]] },
  { code: "MZ", name: "Mizoram", region: "NORTHEAST", lat: 23.16, lng: 92.94, weight: 2, d: [["Aizawl", 23.73, 92.72]] },
  { code: "NL", name: "Nagaland", region: "NORTHEAST", lat: 26.16, lng: 94.9, weight: 2, d: [["Kohima", 25.68, 94.11], ["Dimapur", 25.9, 93.73]] },
  { code: "MN", name: "Manipur", region: "NORTHEAST", lat: 24.66, lng: 93.91, weight: 2, d: [["Imphal West", 24.8, 93.94]] },
  { code: "AR", name: "Arunachal Pradesh", region: "NORTHEAST", lat: 28.22, lng: 94.73, weight: 2, d: [["Papum Pare", 27.1, 93.7], ["Lohit", 27.9, 96.5]] },
  { code: "SK", name: "Sikkim", region: "NORTHEAST", lat: 27.53, lng: 88.51, weight: 2, d: [["Gangtok", 27.33, 88.6]] },
  { code: "CH", name: "Chandigarh", region: "UT", lat: 30.73, lng: 76.78, weight: 2, d: [["Chandigarh", 30.73, 76.78]] },
  { code: "PY", name: "Puducherry", region: "UT", lat: 11.94, lng: 79.81, weight: 2, d: [["Puducherry", 11.93, 79.83]] },
  { code: "LA", name: "Ladakh", region: "UT", lat: 34.2, lng: 77.6, weight: 2, d: [["Leh", 34.16, 77.58], ["Kargil", 34.55, 76.13]] },
  { code: "AN", name: "Andaman & Nicobar", region: "UT", lat: 11.74, lng: 92.66, weight: 2, d: [["South Andaman", 11.66, 92.73]] },
  { code: "DN", name: "Dadra & Nagar Haveli and Daman & Diu", region: "UT", lat: 20.27, lng: 73.02, weight: 2, d: [["Daman", 20.4, 72.83]] },
];

const SCHEMES = [
  { name: "SMILE (Marginalised Individuals Livelihood)", types: ["Shelter & Rehabilitation Centre", "Livelihood Centre"] },
  { name: "Deendayal Disabled Rehabilitation Scheme", types: ["Divyang Support Centre", "Composite Regional Centre", "Early Intervention Centre"] },
  { name: "NAPDDR (Drug Demand Reduction)", types: ["De-addiction Centre", "Counselling & De-addiction Centre", "Community based Rehab Unit"] },
  { name: "Integrated Programme for Older Persons", types: ["Old Age Home", "Senior Citizen Care Centre", "Respite Care Centre"] },
  { name: "PM-DAKSH (Skill Development)", types: ["Skill Development Centre", "Vocational Training Institute"] },
  { name: "ADIP Scheme (Assistive Devices)", types: ["Assistive Device Distribution Centre", "Divyang Support Centre"] },
  { name: "Assistance for Prevention of Alcoholism & Substance Abuse", types: ["De-addiction Centre", "Awareness & Counselling Centre"] },
];

const NAME_A = ["Samarth", "Nirmaya", "Ashray", "Seva", "Kalyan", "Pragati", "Jagriti", "Saksham", "Ujjwal", "Anand", "Kiran", "Vatsalya", "Shanti", "Nayi Subah", "Sankalp", "Udaan", "Aarambh", "Parivartan", "Disha", "Jyoti", "Sahyog", "Samarpan", "Anchal", "Svatantra", "Nirbhay", "Akshar", "Vidya", "Sushrusha", "Aastha", "Maitri", "Prayas", "Sarthak", "Balaji", "Gandhi Smriti", "Deen Dayal", "Nanak", "Buddha", "Basava", "Ambedkar", "Vivekananda"];
const NAME_B = ["Society", "Trust", "Foundation", "Sanstha", "Mandal", "Association", "Samiti", "Welfare Council"];
const INSPECTOR_FIRST = ["Anil", "Sunita", "Rajesh", "Meena", "Vikram", "Priya", "Arun", "Kavita", "Suresh", "Lakshmi", "Ravi", "Deepa", "Naveen", "Anitha", "Prakash", "Sneha", "Manoj", "Rekha", "Girish", "Farah", "Imran", "Joseph", "Nisha", "Rohit", "Satish", "Uma", "Vinod", "Yashoda", "Karthik", "Bhavna"];
const INSPECTOR_LAST = ["Kumar", "Sharma", "Reddy", "Naik", "Iyer", "Singh", "Patil", "Das", "Verma", "Menon", "Chauhan", "Bora", "Rao", "Joshi", "Pillai", "Yadav", "Kaur", "Nair", "Mishra", "Hegde"];
const COMPLAINT_CATEGORIES = ["Service delivery delay", "Staff behaviour", "Food quality", "Hygiene & sanitation", "Fund utilisation concern", "Attendance irregularity", "Infrastructure gap", "Scholarship disbursement", "Medical support", "Documentation issue"];
const DEVICES = ["JD-Inspector-Tab-01", "JD-Inspector-Tab-07", "JD-Field-Android-12", "JD-Field-Android-19", "JD-Inspector-Tab-04"];
const ZONES: Camera["zone"][] = ["RECEPTION", "CLASSROOM", "DINING_AREA", "ACTIVITY_AREA", "DORMITORY", "WORKSHOP", "GATE"];

function daysAgoIso(days: number, hourOffset = 0) {
  return new Date(NOW - days * 86400000 - hourOffset * 3600000).toISOString();
}

function hexHash(rnd: () => number, len: number) {
  const chars = "0123456789abcdef";
  let out = "";
  for (let i = 0; i < len; i += 1) out += chars[Math.floor(rnd() * 16)];
  return out;
}

function buildGroundTruth(riskFactors: RiskFactor[], rnd: () => number): { score: number; breakdown: GroundTruthBreakdownItem[] } {
  const penalty = riskFactors.reduce((s, f) => s + f.points, 0);
  const base = clamp(Math.round(100 - penalty * 0.78 + intBetween(rnd, -4, 4)), 8, 98);
  const dims: { key: string; label: string; weight: number; note: string }[] = [
    { key: "attendance", label: "Attendance Consistency", weight: 0.22, note: "Reported attendance vs AI-observed occupancy" },
    { key: "evidence", label: "Evidence Integrity", weight: 0.16, note: "Geo / timestamp / device / duplicate checks" },
    { key: "cctv", label: "CCTV Reliability", weight: 0.14, note: "Stream uptime and frame continuity" },
    { key: "inspection", label: "Inspection Compliance", weight: 0.16, note: "Inspection frequency and closure quality" },
    { key: "feedback", label: "Beneficiary Feedback", weight: 0.14, note: "Aggregated anonymous feedback signals" },
    { key: "operations", label: "Operational Activity", weight: 0.1, note: "Observed activity during operating hours" },
    { key: "reporting", label: "Reporting Consistency", weight: 0.08, note: "Periodic report completeness and plausibility" },
  ];
  const map: Record<string, number> = {
    attendance: base + 6, evidence: base + 12, cctv: base - 4, inspection: base + 3,
    feedback: base - 7, operations: base + 1, reporting: base + 8,
  };
  const breakdown = dims.map((d) => ({
    key: d.key, label: d.label, weight: d.weight, note: d.note,
    score: clamp(Math.round(map[d.key] + intBetween(rnd, -5, 5)), 5, 99),
  }));
  const weighted = breakdown.reduce((s, b) => s + b.score * b.weight, 0);
  return { score: clamp(Math.round(weighted), 8, 98), breakdown };
}

export function generateDataset(): Dataset {
  const rnd = mulberry32(20260218);
  const states: StateEntity[] = STATE_SEEDS.map((s) => ({ code: s.code, name: s.name, region: s.region, lat: s.lat, lng: s.lng }));
  const districts: DistrictEntity[] = [];
  STATE_SEEDS.forEach((s) => s.d.forEach(([name, lat, lng], i) => {
    districts.push({ code: `${s.code}-D${String(i + 1).padStart(2, "0")}`, name, stateCode: s.code, lat, lng });
  }));

  const institutes: Institute[] = [];
  const totalWeight = STATE_SEEDS.reduce((s, x) => s + x.weight, 0);
  const targetInstitutes = 312;
  const usedNames = new Set<string>();

  STATE_SEEDS.forEach((state) => {
    const count = Math.max(2, Math.round((state.weight / totalWeight) * targetInstitutes));
    for (let i = 0; i < count; i += 1) {
      const r = mulberry32(hashString(`${state.code}-${i}-ins`) % 100000);
      const district = state.d[Math.floor(r() * state.d.length)];
      const scheme = SCHEMES[Math.floor(r() * SCHEMES.length)];
      const type = scheme.types[Math.floor(r() * scheme.types.length)];
      let name = "";
      for (let t = 0; t < 24; t += 1) {
        const candidate = `${pick(r, NAME_A)} ${type}${r() > 0.55 ? ` (${pick(r, NAME_B)})` : ""}`;
        if (!usedNames.has(candidate)) { name = candidate; break; }
      }
      if (!name) name = `${pick(r, NAME_A)} ${type} ${i + 1}`;
      usedNames.add(name);

      const id = `INS-${state.code}-${10400 + i * 7 + Math.floor(r() * 5)}`;
      const capacity = intBetween(r, 40, 320);
      const claimed = Math.round(capacity * (r() * 0.7 + 0.45));
      const obsRatio = r() < 0.28 ? 0.28 + r() * 0.3 : 0.7 + r() * 0.32;
      const observed = Math.max(6, Math.round(claimed * obsRatio));
      const attendanceReported = clamp(Math.round(claimed * (0.72 + r() * 0.28)), 10, 4000);
      const attendanceCctv = clamp(Math.round(attendanceReported * (r() < 0.3 ? 0.32 + r() * 0.25 : 0.78 + r() * 0.22)), 4, 4000);
      const attendanceInspector = clamp(Math.round(attendanceCctv * (0.85 + r() * 0.4)), 4, 4000);
      const beneficiaryConfirmations = clamp(Math.round(attendanceCctv * (0.7 + r() * 0.45)), 3, 4000);
      const cctvCameras = intBetween(r, 1, 5);
      const offlineCams = r() < 0.22 ? intBetween(r, 1, cctvCameras) : 0;
      const cctvUptime = clamp(Math.round((100 - offlineCams * 6 - r() * 8) * 10) / 10, 62, 99.9);
      const lastInspection = intBetween(r, 2, 210);
      const complaintCount = intBetween(r, 0, 24);
      const complaintTrend = intBetween(r, -25, 62);
      const fundAllocated = Math.round((r() * 42 + 12) * 10) / 10;
      const utilPct = 0.35 + r() * 0.68;
      const fundUtilized = Math.round(fundAllocated * Math.min(utilPct, 1.08) * 10) / 10;
      const registrationValid = r() > 0.09;

      const factors: RiskFactor[] = [];
      const mismatchPct = (attendanceReported - attendanceCctv) / attendanceReported;
      if (mismatchPct > 0.32) factors.push({ label: "Attendance mismatch", severity: mismatchPct > 0.45 ? "HIGH" : "MEDIUM", points: mismatchPct > 0.5 ? 18 : 14, detail: `Reported ${attendanceReported} vs CCTV-observed ${attendanceCctv} (${Math.round(mismatchPct * 100)}% deviation).` });
      if (cctvUptime < 88) factors.push({ label: "CCTV downtime", severity: cctvUptime < 76 ? "HIGH" : "MEDIUM", points: cctvUptime < 76 ? 12 : 8, detail: `Camera uptime at ${cctvUptime}% over the last 30 days.` });
      if (complaintTrend > 22 && complaintCount > 4) factors.push({ label: "Complaint increase", severity: complaintTrend > 40 ? "HIGH" : "MEDIUM", points: complaintTrend > 40 ? 9 : 6, detail: `${complaintCount} complaints, ${complaintTrend > 0 ? "+" : ""}${complaintTrend}% over previous month.` });
      if (lastInspection > 90) factors.push({ label: "Inspection overdue", severity: lastInspection > 150 ? "HIGH" : "MEDIUM", points: lastInspection > 150 ? 8 : 6, detail: `Last physical inspection ${lastInspection} days ago.` });
      else if (lastInspection > 60) factors.push({ label: "Inspection overdue", severity: "LOW", points: 4, detail: `Last physical inspection ${lastInspection} days ago.` });
      if (observed / claimed < 0.62) factors.push({ label: "Operational inactivity", severity: observed / claimed < 0.45 ? "HIGH" : "MEDIUM", points: observed / claimed < 0.45 ? 9 : 6, detail: `Beneficiary utilisation ${Math.round((observed / claimed) * 100)}% of sanctioned strength.` });
      if (!registrationValid) factors.push({ label: "Registration validity", severity: "HIGH", points: 10, detail: "Registration certificate renewal pending beyond grace period." });
      if (fundUtilized / fundAllocated > 0.99 || fundUtilized / fundAllocated < 0.45) factors.push({ label: "Fund utilisation anomaly", severity: "MEDIUM", points: 6, detail: `Utilisation at ${Math.round((fundUtilized / fundAllocated) * 100)}% of released allocation.` });
      if (r() > 0.7) factors.push({ label: "Reporting inconsistency", severity: "LOW", points: 4, detail: "Periodic progress report figures deviate from prior period trend." });
      if (r() > 0.82) factors.push({ label: "Evidence pattern anomaly", severity: "MEDIUM", points: 5, detail: "Cluster of evidence captured from identical GPS coordinates." });

      const riskScore = clamp(Math.round(16 + factors.reduce((s, f) => s + f.points, 0) + intBetween(r, -3, 3)), 6, 99);
      const gt = buildGroundTruth(factors, r);
      const outcomeScore = clamp(Math.round(gt.score * 0.55 + (100 - riskScore) * 0.3 + intBetween(r, 0, 14)), 12, 97);
      const risk = riskLevelOf(riskScore);
      const health = risk === "CRITICAL" ? "CRITICAL" : risk === "HIGH" ? "HIGH_RISK" : risk === "MODERATE" ? "NEEDS_REVIEW" : "HEALTHY";
      const main = factors.slice().sort((a, b) => b.points - a.points)[0];

      institutes.push({
        id, name, type, scheme: scheme.name,
        stateCode: state.code, stateName: state.name,
        districtCode: districts.find((d) => d.stateCode === state.code && d.name === district[0])?.code ?? `${state.code}-D01`,
        districtName: district[0],
        lat: district[2] + (r() - 0.5) * 0.34, lng: district[1] + (r() - 0.5) * 0.34,
        status: risk === "CRITICAL" || risk === "HIGH" ? "NEEDS_REVIEW" : "ACTIVE",
        health, registrationNo: `${state.code}/NGO/${2009 + intBetween(r, 0, 16)}/${intBetween(r, 100, 999)}`,
        registrationValid, establishedYear: 1996 + intBetween(r, 0, 28),
        riskScore, riskLevel: risk, groundTruthScore: gt.score, outcomeScore,
        evidenceIntegrityScore: clamp(intBetween(r, 68, 99), 40, 99),
        beneficiariesClaimed: claimed, beneficiariesObserved: observed,
        attendanceReported, attendanceCctv, attendanceInspector, beneficiaryConfirmations,
        staffStrength: intBetween(r, 6, 64), staffAttendancePct: intBetween(r, 58, 97),
        cctvCameras, cctvOnline: cctvCameras - offlineCams, cctvUptimePct: cctvUptime,
        lastInspectionDaysAgo: lastInspection, inspectionsDone: intBetween(r, 2, 22),
        inspectionOverdueDays: Math.max(0, lastInspection - 90),
        nextInspectionInDays: r() > 0.25 ? intBetween(r, 1, 45) : null,
        complaintCount, complaintTrendPct: complaintTrend,
        fundAllocatedLakh: fundAllocated, fundReleasedLakh: Math.round(fundAllocated * (0.8 + r() * 0.2) * 10) / 10,
        fundUtilizedLakh: fundUtilized, capacity,
        riskFactors: factors, groundTruthBreakdown: gt.breakdown,
        aiSummary: mismatchPct > 0.32
          ? `Institute has maintained periodic reporting, however a ${Math.round(mismatchPct * 100)}% deviation exists between reported beneficiary attendance and AI-observed occupancy over the last 14 days. Verification through surprise field inspection is recommended.`
          : `Operational activity is broadly consistent with reported data. Ground-truth consistency of ${gt.score}/100 with ${factors.length} active risk indicator(s).`,
        aiFindings: [
          { kind: "FINDING", text: mismatchPct > 0.32 ? `Reported attendance exceeds CCTV observation by ${attendanceReported - attendanceCctv} beneficiaries.` : "Reported attendance is within tolerance of observed occupancy." },
          { kind: "FINDING", text: `${cctvCameras - offlineCams}/${cctvCameras} cameras online; uptime ${cctvUptime}% in the monitoring window.` },
          { kind: "FINDING", text: `${inspectionsDonePlaceholder(r)} periodic reports received; outcome score ${outcomeScore}/100.` },
          { kind: "WARNING", text: complaintTrend > 22 ? `Complaint volume up ${complaintTrend}% month-on-month.` : "No material change in complaint volume." },
          { kind: "WARNING", text: lastInspection > 90 ? `Physical inspection overdue by ${lastInspection - 90} days.` : "Inspection cycle is on schedule." },
          { kind: "ACTION", text: mismatchPct > 0.4 ? "Conduct surprise inspection with geo-verified evidence capture." : "Continue routine monitoring and desk review." },
        ],
        mainRiskFactor: main?.label ?? "No dominant risk factor",
        recommendedAction: mismatchPct > 0.4 ? "SURPRISE INSPECTION" : risk === "HIGH" || risk === "CRITICAL" ? "PRIORITY INSPECTION" : lastInspection > 90 ? "SCHEDULE INSPECTION" : "ROUTINE MONITORING",
        outcomeBreakdown: [
          { label: "Operational delivery", score: clamp(outcomeScore + intBetween(r, -8, 10), 10, 99) },
          { label: "Beneficiary reach", score: clamp(Math.round((observed / claimed) * 100), 8, 99) },
          { label: "Attendance", score: clamp(100 - Math.round(mismatchPct * 100), 8, 99) },
          { label: "Feedback", score: clamp(intBetween(r, 48, 92), 10, 99) },
          { label: "Compliance", score: clamp(100 - riskScore / 1.6, 12, 99) },
        ],
      });
    }
  });

  // ---- Flagship demo institute (Demo Scenario anchor) -------------------
  const flagship = institutes.find((i) => i.stateCode === "KA" && i.districtName === "Bengaluru Urban");
  if (flagship) {
    Object.assign(flagship, {
      id: "INS-KA-10427",
      name: "Nirmaya Rehabilitation & Skill Centre",
      riskScore: 91, riskLevel: "CRITICAL" as const, health: "CRITICAL" as const,
      groundTruthScore: 43, outcomeScore: 58, evidenceIntegrityScore: 74,
      beneficiariesClaimed: 2431, beneficiariesObserved: 1120,
      attendanceReported: 92, attendanceCctv: 43, attendanceInspector: 47, beneficiaryConfirmations: 54,
      staffStrength: 38, staffAttendancePct: 71, cctvCameras: 4, cctvOnline: 4, cctvUptimePct: 96.4,
      lastInspectionDaysAgo: 112, inspectionsDone: 7, inspectionOverdueDays: 22,
      nextInspectionInDays: null, complaintCount: 19, complaintTrendPct: 37,
      fundAllocatedLakh: 240, fundReleasedLakh: 210, fundUtilizedLakh: 180, capacity: 260,
      registrationValid: true, status: "NEEDS_REVIEW",
      mainRiskFactor: "Attendance mismatch", recommendedAction: "SURPRISE INSPECTION",
      aiSummary:
        "Institute has maintained satisfactory operational activity, but a significant discrepancy exists between reported beneficiary attendance and AI-observed occupancy over the last 14 days. Reported attendance of 92 against 43 observed across 4 cameras indicates a potential reporting inconsistency that requires verification through surprise field inspection.",
      aiFindings: [
        { kind: "FINDING", text: "Reported attendance (92) exceeds AI-observed occupancy (43) by 49 beneficiaries in the 09:00–17:00 window." },
        { kind: "FINDING", text: "Fund utilisation at 75% of allocation with 2,431 beneficiaries claimed against 1,120 observed." },
        { kind: "FINDING", text: "4/4 cameras online; stream continuity stable over the last 7 days." },
        { kind: "WARNING", text: "Complaint volume increased 37% over the previous month, led by service delivery delay." },
        { kind: "WARNING", text: "Last physical inspection 112 days ago; cycle overdue by 22 days." },
        { kind: "ACTION", text: "Conduct surprise inspection with random video-conference verification and geo-tagged evidence capture." },
      ],
      riskFactors: [
        { label: "Attendance mismatch", severity: "HIGH", points: 18, detail: "Reported 92 vs CCTV-observed 43 (53% deviation)." },
        { label: "Inspection overdue", severity: "HIGH", points: 8, detail: "Last physical inspection 112 days ago." },
        { label: "Complaint increase", severity: "MEDIUM", points: 9, detail: "19 complaints, +37% month-on-month." },
        { label: "Fund utilisation anomaly", severity: "MEDIUM", points: 6, detail: "Utilisation 75% with observed reach 46% of claimed." },
        { label: "Operational inactivity", severity: "MEDIUM", points: 9, detail: "Observed beneficiary utilisation 46% of claimed strength." },
      ],
      groundTruthBreakdown: [
        { key: "attendance", label: "Attendance Consistency", weight: 0.22, score: 38, note: "Reported attendance vs AI-observed occupancy" },
        { key: "evidence", label: "Evidence Integrity", weight: 0.16, score: 74, note: "Geo / timestamp / device / duplicate checks" },
        { key: "cctv", label: "CCTV Reliability", weight: 0.14, score: 96, note: "Stream uptime and frame continuity" },
        { key: "inspection", label: "Inspection Compliance", weight: 0.16, score: 41, note: "Inspection frequency and closure quality" },
        { key: "feedback", label: "Beneficiary Feedback", weight: 0.14, score: 52, note: "Aggregated anonymous feedback signals" },
        { key: "operations", label: "Operational Activity", weight: 0.1, score: 61, note: "Observed activity during operating hours" },
        { key: "reporting", label: "Reporting Consistency", weight: 0.08, score: 35, note: "Periodic report completeness and plausibility" },
      ],
      outcomeBreakdown: [
        { label: "Operational delivery", score: 82 }, { label: "Beneficiary reach", score: 46 },
        { label: "Attendance", score: 47 }, { label: "Feedback", score: 58 }, { label: "Compliance", score: 63 },
      ],
    });
  }

  // ---- Cameras ----------------------------------------------------------
  const cameras: Camera[] = [];
  institutes.forEach((inst) => {
    for (let c = 1; c <= inst.cctvCameras; c += 1) {
      const r = mulberry32(hashString(`${inst.id}-cam-${c}`) % 999983);
      const online = c <= inst.cctvOnline;
      const zone = ZONES[(c - 1) % ZONES.length];
      const perCamAttendance = Math.max(4, Math.round(inst.attendanceCctv / Math.max(1, inst.cctvOnline)));
      const headcount = online ? clamp(intBetween(r, Math.max(2, perCamAttendance - 9), perCamAttendance + 7), 0, 200) : 0;
      const detections = Array.from({ length: Math.min(headcount, 9) }, (_, k) => ({
        x: 0.08 + ((k * 0.13 + r() * 0.06) % 0.78), y: 0.3 + r() * 0.42, w: 0.07 + r() * 0.03, h: 0.16 + r() * 0.08,
        id: 1000 + k, conf: Math.round((0.82 + r() * 0.16) * 100) / 100,
      }));
      const capacity = Math.max(20, Math.round(inst.capacity / Math.max(1, inst.cctvCameras)));
      const hours = ["06:00", "08:00", "10:00", "11:00", "12:00", "13:00", "14:00", "16:00", "18:00", "20:00"];
      const occupancyTrend = hours.map((h, idx) => ({
        hour: h,
        count: clamp(Math.round(headcount * (0.55 + 0.5 * Math.sin((idx / hours.length) * Math.PI) + r() * 0.18)), 0, capacity + 15),
      }));
      cameras.push({
        id: `CAM-${inst.id.replace("INS-", "")}-${String(c).padStart(2, "0")}`,
        instituteId: inst.id, instituteName: inst.name, districtName: inst.districtName, stateName: inst.stateName,
        label: `Camera ${String(c).padStart(2, "0")}`, zone, online,
        streamStatus: online ? (r() > 0.94 ? "DEGRADED" : "LIVE") : "OFFLINE",
        fps: online ? Math.round((18 + r() * 12) * 10) / 10 : 0,
        latencyMs: online ? intBetween(r, 180, 940) : 0,
        quality: pick(r, ["HD_1080P", "HD_720P", "SD_480P"] as const),
        aiVision: online ? "ACTIVE" : "UNAVAILABLE",
        lastFrameSecondsAgo: online ? intBetween(r, 1, 9) : intBetween(r, 240, 5400),
        lastOnlineMinutesAgo: online ? 0 : intBetween(r, 4, 320),
        headcount, peakHeadcount: clamp(Math.round(headcount * (1.2 + r() * 0.5)), 0, 240),
        avgHeadcount: clamp(Math.round(headcount * (0.7 + r() * 0.35)), 0, 200),
        capacity, reportedAttendance: Math.max(4, Math.round(inst.attendanceReported / Math.max(1, inst.cctvCameras))),
        detectionConfidence: Math.round((0.86 + r() * 0.12) * 100) / 100,
        detections: online ? detections : [],
        occupancyTrend,
        anomaly: !online
          ? "CAMERA_OFFLINE"
          : headcount / capacity > 0.92 ? "OVERCAPACITY"
          : headcount === 0 ? "EMPTY_DURING_OPERATING_HOURS"
          : Math.abs(inst.attendanceReported / Math.max(1, inst.cctvCameras) - headcount) > 18 ? "ATTENDANCE_MISMATCH"
          : null,
      });
    }
  });

  // ---- Inspectors -------------------------------------------------------
  const inspectors: Inspector[] = [];
  institutes.reduce<Set<string>>((seen, inst) => { seen.add(inst.stateCode); return seen; }, new Set());
  STATE_SEEDS.forEach((state, si) => {
    const count = Math.max(2, Math.round(state.weight / 2.4));
    for (let i = 0; i < count; i += 1) {
      const r = mulberry32(hashString(`${state.code}-insp-${i}`) % 777771);
      const district = state.d[Math.floor(r() * state.d.length)];
      const integrityScore = intBetween(r, 58, 99);
      const flags: string[] = [];
      if (integrityScore < 72) flags.push("Repeated institute assignments above threshold");
      if (r() > 0.78) flags.push("Unusually similar inspection outcomes");
      if (r() > 0.86) flags.push("Abnormal inspection duration pattern");
      if (r() > 0.9) flags.push("Evidence completeness below regional median");
      inspectors.push({
        id: `INSP-OF-${state.code}-${String(si * 4 + i + 1).padStart(3, "0")}`,
        name: `${pick(r, INSPECTOR_FIRST)} ${pick(r, INSPECTOR_LAST)}`,
        stateCode: state.code, stateName: state.name, region: `${state.name} Region-${intBetween(r, 1, 4)}`,
        status: pick(r, ["ONLINE", "AVAILABLE", "ON_INSPECTION", "OFFLINE", "AVAILABLE", "ONLINE"] as const),
        lat: district[1] + (r() - 0.5) * 0.5, lng: district[2] + (r() - 0.5) * 0.5,
        currentAssignment: null, currentInstituteId: null,
        lastInspectionDaysAgo: intBetween(r, 0, 26),
        inspectionsCompleted: intBetween(r, 24, 340),
        avgInspectionMinutes: intBetween(r, 42, 168),
        evidenceQualityPct: intBetween(r, 62, 99),
        integrityScore,
        integrityFlags: flags,
        phoneMasked: `+91 9${intBetween(r, 0, 9)}XXXX${intBetween(r, 100, 999)}`,
        integrityNote: flags.length
          ? "Review recommended — pattern indicator only, no conclusion of wrongdoing."
          : "No unusual pattern indicators in the current review window.",
      });
    }
  });

  // ---- Inspections ------------------------------------------------------
  const inspections: Inspection[] = [];
  const evidence: Evidence[] = [];
  const evidenceTypes: EvidenceType[] = ["LIVE_PHOTO", "LIVE_VIDEO", "INSPECTION_REPORT", "CCTV_SNAPSHOT", "VC_RECORD", "DOCUMENT"];
  const sortedByRisk = institutes.slice().sort((a, b) => b.riskScore - a.riskScore);
  const activeStatuses = ["ASSIGNED", "EN_ROUTE", "ARRIVED", "GEOFENCE_VERIFIED", "INSPECTION_ACTIVE", "EVIDENCE_CAPTURE"] as const;

  sortedByRisk.slice(0, 34).forEach((inst, idx) => {
    const r = mulberry32(hashString(`${inst.id}-active-insp`) % 524287);
    const inspector = inspectors.filter((x) => x.stateCode === inst.stateCode)[idx % Math.max(1, inspectors.filter((x) => x.stateCode === inst.stateCode).length)];
    if (!inspector) return;
    const status = activeStatuses[idx % activeStatuses.length];
    const assignedAt = daysAgoIso(r() * 0.4, r() * 4);
    inspections.push({
      id: `INSP-2026-${String(2800 + idx).padStart(6, "0")}`,
      instituteId: inst.id, instituteName: inst.name, districtName: inst.districtName, stateName: inst.stateName,
      inspectorId: inspector.id, inspectorName: inspector.name,
      mode: idx % 3 === 0 ? "AI_PRIORITY" : idx % 3 === 1 ? "RANDOM" : "MANUAL",
      status, reason: `AI Priority — Risk Score ${inst.riskScore}`,
      assignedAt, scheduledFor: new Date(new Date(assignedAt).getTime() + 3600000).toISOString(),
      startedAt: status === "ASSIGNED" ? null : assignedAt,
      submittedAt: null, durationMinutes: 0,
      distanceKm: Math.round(r() * 24 * 10) / 10, etaMinutes: intBetween(r, 2, 42),
      geofenceVerified: status === "GEOFENCE_VERIFIED" || status === "INSPECTION_ACTIVE" || status === "EVIDENCE_CAPTURE",
      evidenceCount: status === "EVIDENCE_CAPTURE" ? intBetween(r, 3, 9) : 0,
      findings: [], riskBefore: inst.riskScore, riskAfter: null, score: null,
      locationHidden: status === "ASSIGNED", occupancyObserved: null, vcInitiated: false,
    });
    inspector.status = status === "ASSIGNED" ? "ONLINE" : "ON_INSPECTION";
    inspector.currentAssignment = `INSP-2026-${String(2800 + idx).padStart(6, "0")}`;
    inspector.currentInstituteId = inst.id;
  });

  institutes.forEach((inst, idx) => {
    const r = mulberry32(hashString(`${inst.id}-hist`) % 262141);
    const stateInspectors = inspectors.filter((x) => x.stateCode === inst.stateCode);
    if (!stateInspectors.length) return;
    const closed = intBetween(r, 2, 6);
    for (let k = 0; k < closed; k += 1) {
      const insp = stateInspectors[Math.floor(r() * stateInspectors.length)];
      const day = inst.lastInspectionDaysAgo + k * intBetween(r, 30, 110);
      const riskBefore = clamp(inst.riskScore + intBetween(r, -12, 16), 8, 99);
      const riskAfter = clamp(riskBefore + intBetween(r, -14, 8), 5, 99);
      const inspectionId = `INSP-2025-${String(90000 + idx * 11 + k).padStart(6, "0")}`;
      const capturedAt = daysAgoIso(day, -intBetween(r, 1, 8));
      const occupancy = clamp(Math.round(inst.attendanceInspector * (0.8 + r() * 0.5)), 3, 4000);
      inspections.push({
        id: inspectionId, instituteId: inst.id, instituteName: inst.name,
        districtName: inst.districtName, stateName: inst.stateName,
        inspectorId: insp.id, inspectorName: insp.name,
        mode: pick(r, ["RANDOM", "AI_PRIORITY", "MANUAL"] as const),
        status: k === 0 ? "REPORT_SUBMITTED" : "CLOSED",
        reason: r() > 0.5 ? `AI Priority — Risk Score ${riskBefore}` : "Randomised allocation — cycle rotation",
        assignedAt: daysAgoIso(day + 1), scheduledFor: daysAgoIso(day),
        startedAt: daysAgoIso(day, -1), submittedAt: daysAgoIso(day, -3),
        durationMinutes: intBetween(r, 45, 220), distanceKm: Math.round(r() * 40 * 10) / 10,
        etaMinutes: 0, geofenceVerified: true,
        evidenceCount: intBetween(r, 2, 12), riskBefore, riskAfter,
        score: clamp(Math.round(40 + (100 - riskAfter) * 0.5), 10, 99), locationHidden: false,
        occupancyObserved: occupancy, vcInitiated: r() > 0.7,
        findings: [
          { label: "Occupancy verification", severity: occupancy < inst.attendanceReported * 0.7 ? "HIGH" : "OK", text: `${occupancy} beneficiaries physically counted against ${inst.attendanceReported} reported.` },
          { label: "Infrastructure", severity: r() > 0.7 ? "MEDIUM" : "OK", text: pick(r, ["Adequate for sanctioned strength.", "Minor maintenance gaps noted in activity area.", "Sanitation facilities require attention."]) },
          { label: "Records & documentation", severity: r() > 0.62 ? "MEDIUM" : "OK", text: pick(r, ["Attendance registers consistent with observed occupancy.", "Partial records pending for last quarter.", "Utilisation certificates available."]) },
          { label: "Staff presence", severity: r() > 0.78 ? "LOW" : "OK", text: `${intBetween(r, 4, 30)} of ${inst.staffStrength} staff present during visit.` },
        ],
      });
      // evidence for historical inspections
      const evCount = intBetween(r, 1, 3);
      for (let e = 0; e < evCount; e += 1) {
        const integrity = intBetween(r, 62, 99);
        const flagged = integrity < 72;
        evidence.push({
          id: `EVD-2025-${String(70000 + idx * 29 + k * 4 + e).padStart(5, "0")}`,
          inspectionId, instituteId: inst.id, instituteName: inst.name,
          inspectorId: insp.id, inspectorName: insp.name,
          type: evidenceTypes[(e + k) % evidenceTypes.length],
          capturedAt: new Date(new Date(capturedAt).getTime() + e * 600000).toISOString(),
          lat: inst.lat + (r() - 0.5) * 0.004, lng: inst.lng + (r() - 0.5) * 0.004,
          device: pick(r, DEVICES), sizeKb: intBetween(r, 240, 24000),
          hash: `sha256:${hexHash(r, 40)}`, integrityScore: integrity,
          status: flagged ? "FLAGGED" : r() > 0.22 ? "VERIFIED" : "PENDING_REVIEW",
          checks: [
            { label: "GPS verified", pass: integrity > 70, note: `Geo-tag within ${Math.round(r() * 40)} m of institute geofence` },
            { label: "Timestamp verified", pass: integrity > 68, note: "Device clock matched NTP within 2 s" },
            { label: "Duplicate check", pass: integrity > 74, note: "No perceptual hash collision in vault" },
            { label: "Device verified", pass: integrity > 80, note: "Registered field device certificate" },
          ],
          aiNote: flagged
            ? "Evidence requires manual verification — similarity detected with a previously submitted item."
            : "No anomalies detected in capture metadata or perceptual hash.",
        });
      }
    }
  });

  // Flagship active inspection
  const flagshipInsp = inspections.find((i) => i.instituteId === "INS-KA-10427");
  if (flagshipInsp) {
    Object.assign(flagshipInsp, {
      id: "INSP-2026-002841", status: "INSPECTION_ACTIVE", mode: "AI_PRIORITY",
      reason: "AI Priority — Risk Score 91 (Demo Scenario)",
      geofenceVerified: true, locationHidden: false, evidenceCount: 4,
      occupancyObserved: 47, distanceKm: 1.8, etaMinutes: 0,
      findings: [
        { label: "Occupancy verification", severity: "HIGH", text: "47 beneficiaries physically counted against 92 reported." },
        { label: "Attendance registers", severity: "HIGH", text: "Register shows 88 marks; CCTV observation for the same window is 43." },
        { label: "Infrastructure", severity: "OK", text: "Adequate for sanctioned strength of 260." },
        { label: "Staff presence", severity: "MEDIUM", text: "27 of 38 staff present during visit." },
      ],
    });
  }

  // ---- Alerts -----------------------------------------------------------
  const alerts: Alert[] = [];
  const alertTemplates: { category: string; title: string; severity: Alert["severity"]; what: (i: Institute) => string; why: string; impact: number; action: string }[] = [
    { category: "ATTENDANCE_MISMATCH", title: "Potential attendance mismatch", severity: "CRITICAL", what: (i) => `Observed occupancy ${i.attendanceCctv} against reported attendance ${i.attendanceReported}.`, why: "Reported attendance materially exceeds independent AI observation during the same window.", impact: 18, action: "Verify during surprise inspection" },
    { category: "CCTV_OFFLINE", title: "CCTV feed offline", severity: "HIGH", what: (i) => `${i.cctvCameras - i.cctvOnline} of ${i.cctvCameras} cameras offline at ${i.name}.`, why: "Observation coverage is reduced, limiting ground-truth verification.", impact: 12, action: "Escalate to institute for restoration" },
    { category: "INSPECTION_OVERDUE", title: "Inspection overdue", severity: "HIGH", what: (i) => `Last inspection ${i.lastInspectionDaysAgo} days ago (cycle 90 days).`, why: "Inspection cycle breach reduces independent verification frequency.", impact: 7, action: "Assign priority inspection" },
    { category: "COMPLAINT_SPIKE", title: "Complaint volume spike", severity: "MEDIUM", what: (i) => `Complaints up ${i.complaintTrendPct}% with ${i.complaintCount} open items.`, why: "Sustained complaint growth often precedes service delivery failure.", impact: 9, action: "Review institute and schedule inspection" },
    { category: "EVIDENCE_ANOMALY", title: "Evidence pattern anomaly", severity: "MEDIUM", what: () => "Cluster of evidence items captured from near-identical GPS coordinates.", why: "Evidence clustering may indicate non-field capture; verification required.", impact: 6, action: "Manual verification of evidence chain" },
    { category: "FUND_ANOMALY", title: "Fund utilisation anomaly", severity: "HIGH", what: (i) => `Utilisation ${Math.round((i.fundUtilizedLakh / i.fundAllocatedLakh) * 100)}% with observed reach ${Math.round((i.beneficiariesObserved / i.beneficiariesClaimed) * 100)}%.`, why: "Financial utilisation is not aligned with observed beneficiary activity.", impact: 11, action: "Desk audit followed by field inspection" },
    { category: "OPERATIONAL_INACTIVITY", title: "Operational inactivity", severity: "MEDIUM", what: (i) => `Zero occupancy recorded across cameras during scheduled operating hours at ${i.name}.`, why: "Empty facility during operating hours indicates potential service disruption.", impact: 8, action: "Confirm operating status with district officer" },
    { category: "DATA_INCONSISTENCY", title: "Cross-source data inconsistency", severity: "LOW", what: (i) => `Report ${i.beneficiariesClaimed}, attendance ${i.attendanceReported}, CCTV ${i.attendanceCctv}, inspector ${i.attendanceInspector}.`, why: "Five independent sources do not reconcile within tolerance.", impact: 5, action: "Request clarification from institute" },
  ];
  institutes.forEach((inst, idx) => {
    const r = mulberry32(hashString(`${inst.id}-alert`) % 131071);
    const count = inst.riskScore > 78 ? 3 : inst.riskScore > 55 ? 2 : inst.riskScore > 32 ? 1 : r() > 0.7 ? 1 : 0;
    for (let k = 0; k < count; k += 1) {
      const tpl = alertTemplates[(idx + k) % alertTemplates.length];
      alerts.push({
        id: `ALT-2026-${String(40000 + idx * 3 + k).padStart(5, "0")}`,
        severity: tpl.severity, category: tpl.category, title: tpl.title,
        what: tpl.what(inst), why: tpl.why,
        evidenceRef: k % 2 === 0
          ? `${cameras.find((c) => c.instituteId === inst.id)?.id ?? "CAM-NA"} · ${intBetween(r, 9, 17)}:${String(intBetween(r, 10, 59))}`
          : `EVD-2025-${String(70000 + idx * 29 + k).padStart(5, "0")}`,
        riskImpact: tpl.impact, recommendedAction: tpl.action,
        instituteId: inst.id, instituteName: inst.name, stateName: inst.stateName, districtName: inst.districtName,
        createdAt: daysAgoIso(r() * 6, r() * 10), status: r() > 0.72 ? "REVIEWED" : r() > 0.4 ? "ACKNOWLEDGED" : "OPEN",
        cameraId: cameras.find((c) => c.instituteId === inst.id)?.id,
      });
    }
  });

  // ---- Complaints, funds, beneficiaries --------------------------------
  const complaints: Complaint[] = [];
  const funds: FundRecord[] = [];
  const beneficiaries: BeneficiaryStats[] = [];
  institutes.forEach((inst, idx) => {
    const r = mulberry32(hashString(`${inst.id}-misc`) % 8191);
    for (let k = 0; k < Math.min(inst.complaintCount, 3); k += 1) {
      complaints.push({
        id: `CMP-2026-${String(60000 + idx * 4 + k).padStart(5, "0")}`,
        instituteId: inst.id, instituteName: inst.name, districtName: inst.districtName, stateName: inst.stateName,
        category: COMPLAINT_CATEGORIES[(idx + k) % COMPLAINT_CATEGORIES.length],
        status: pick(r, ["OPEN", "IN_PROGRESS", "RESOLVED", "RESOLVED"] as const),
        severity: inst.riskScore > 75 && k === 0 ? "CRITICAL" : r() > 0.6 ? "HIGH" : "NORMAL",
        receivedAt: daysAgoIso(intBetween(r, 1, 90)), resolvedInDays: r() > 0.45 ? intBetween(r, 2, 34) : null,
        channel: pick(r, ["HELPLINE", "PORTAL", "FIELD", "MOBILE_APP"] as const),
      });
    }
    funds.push({
      id: `FND-${inst.id.replace("INS-", "")}`, instituteId: inst.id, scheme: inst.scheme, fy: "2025-26",
      allocatedLakh: inst.fundAllocatedLakh, releasedLakh: inst.fundReleasedLakh, utilizedLakh: inst.fundUtilizedLakh,
      beneficiaries: inst.beneficiariesClaimed, activities: intBetween(r, 6, 64),
      outcomeScore: inst.outcomeScore, groundTruthScore: inst.groundTruthScore,
      flagged: inst.riskScore > 78 && inst.fundUtilizedLakh / inst.fundAllocatedLakh > 0.92,
      note: inst.riskScore > 78 ? "Utilisation requires field verification." : "Within expected utilisation band.",
    });
    const satisfaction = clamp(100 - Math.round(inst.riskScore * 0.55) + intBetween(r, -6, 10), 22, 96);
    beneficiaries.push({
      instituteId: inst.id, registered: inst.beneficiariesClaimed, served: inst.beneficiariesObserved,
      avgAttendancePct: clamp(100 - Math.abs(Math.round(((inst.attendanceReported - inst.attendanceCctv) / Math.max(1, inst.attendanceReported)) * 100)), 8, 99),
      serviceFrequencyDays: intBetween(r, 3, 28), feedbackResponsePct: intBetween(r, 34, 88),
      satisfactionPct: satisfaction, notSatisfiedPct: 100 - satisfaction,
      serviceReceivedPct: clamp(Math.round((inst.beneficiariesObserved / Math.max(1, inst.beneficiariesClaimed)) * 100), 8, 99),
      complaints: inst.complaintCount, unresolved: Math.round(inst.complaintCount * (r() * 0.5)),
      categories: [
        { label: "Service received as entitled", pct: clamp(Math.round((inst.beneficiariesObserved / Math.max(1, inst.beneficiariesClaimed)) * 100), 10, 99) },
        { label: "Staff behaviour satisfactory", pct: clamp(satisfaction + intBetween(r, -8, 8), 15, 99) },
        { label: "Facilities adequate", pct: clamp(intBetween(r, 42, 94), 15, 99) },
        { label: "Would recommend to others", pct: clamp(satisfaction - intBetween(r, 0, 12), 10, 95) },
      ],
    });
  });

  // ---- Audit trail ------------------------------------------------------
  const auditActions = [
    ["Officer logged in", "AUTH"], ["Opened institute CCTV live view", "CCTV"], ["Started surprise inspection", "INSPECTION"],
    ["Inspector assigned", "ASSIGNMENT"], ["Inspector entered geo-fence", "GEOFENCE"], ["Evidence uploaded", "EVIDENCE"],
    ["AI anomaly detected", "AI"], ["Inspection report generated", "REPORT"], ["Alert acknowledged", "ALERT"],
    ["Fund utilisation report exported", "REPORT"], ["Beneficiary aggregate viewed", "BENEFICIARY"],
    ["Institute risk score reviewed", "RISK"], ["Video conference initiated", "VC"], ["State intelligence panel opened", "MAP"],
  ];
  const auditEvents: AuditEvent[] = [];
  const officers = [
    ["Dr. A. Raghavan, IAS", "NATIONAL_ADMIN"], ["S. Meenakshi, IAS", "STATE_OFFICIAL"],
    ["R. Deshmukh", "DISTRICT_OFFICIAL"], ["K. Balan", "INSPECTION_OFFICER"], ["N. Farooqi, ICAS", "AUDITOR"],
  ];
  for (let i = 0; i < 90; i += 1) {
    const r = mulberry32(hashString(`audit-${i}`) % 4093);
    const inst = institutes[Math.floor(r() * institutes.length)];
    const [action, entity] = auditActions[i % auditActions.length];
    const officer = officers[i % officers.length];
    auditEvents.push({
      id: `AUD-${100000 + i}`, at: daysAgoIso(r() * 5, r() * 12), user: officer[0], role: officer[1],
      action, entity, entityId: inst.id, status: r() > 0.06 ? "SUCCESS" : "PENDING",
      ip: `10.${intBetween(r, 20, 90)}.${intBetween(r, 1, 250)}.${intBetween(r, 2, 250)}`,
    });
  }
  auditEvents.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());

  // ---- Services ---------------------------------------------------------
  const services: SystemService[] = [
    { key: "api", name: "API Gateway", status: "HEALTHY", uptimePct: 99.97, latencyMs: 84, detail: "12 routes · p95 84 ms", region: "Delhi-Mumbai" },
    { key: "db", name: "PostgreSQL + PostGIS", status: "HEALTHY", uptimePct: 99.99, latencyMs: 12, detail: "Primary + read replica · 312 institutes indexed", region: "ap-south-1" },
    { key: "cctv", name: "CCTV Stream Gateway", status: "WARNING", uptimePct: 98.4, latencyMs: 420, detail: "1,048 streams registered · 78 offline", region: "ap-south-1" },
    { key: "mobile", name: "Inspector Mobile Sync", status: "HEALTHY", uptimePct: 99.1, latencyMs: 210, detail: "286 field devices connected", region: "National" },
    { key: "ai", name: "AI Vision & Risk Engine", status: "HEALTHY", uptimePct: 99.6, latencyMs: 640, detail: "Person-detection + risk scoring operational", region: "gpu-ap-south-1" },
    { key: "notify", name: "Notification Service", status: "HEALTHY", uptimePct: 99.8, latencyMs: 96, detail: "Push / SMS / email queue nominal", region: "National" },
    { key: "webrtc", name: "WebRTC Signalling", status: "HEALTHY", uptimePct: 99.2, latencyMs: 150, detail: "Random VC SFU ready · 6 regions", region: "National" },
    { key: "map", name: "Map & Tile Service", status: "HEALTHY", uptimePct: 99.9, latencyMs: 130, detail: "Vector tiles + state boundaries cached", region: "CDN" },
    { key: "sync", name: "Data Synchronisation", status: "WARNING", uptimePct: 97.8, latencyMs: 880, detail: "Nightly PFMS reconciliation lagging 3 hours", region: "National" },
    { key: "storage", name: "Evidence Object Storage", status: "HEALTHY", uptimePct: 99.95, latencyMs: 60, detail: "WORM retention enabled · 4.2 TB used", region: "ap-south-1" },
  ];

  // ---- Notifications ----------------------------------------------------
  const flagAlert = alerts.find((a) => a.instituteId === "INS-KA-10427");
  const notifications: Notification[] = [
    { id: "NTF-1", severity: "CRITICAL", title: "Critical anomaly indicator at Nirmaya Rehabilitation & Skill Centre", detail: "Reported attendance 92 vs AI-observed 43. Review recommended.", at: daysAgoIso(0, 1), read: false, link: "/alerts" },
    { id: "NTF-2", severity: "HIGH", title: "Inspections overdue across 6 states", detail: "68 inspections have crossed the 90-day cycle window.", at: daysAgoIso(0, 2), read: false, link: "/inspections" },
    { id: "NTF-3", severity: "MEDIUM", title: "CCTV offline at 78 institutions", detail: "Observation coverage reduced — restoration escalated.", at: daysAgoIso(0, 4), read: false, link: "/live-monitoring" },
    { id: "NTF-4", severity: "LOW", title: "Inspection report submitted", detail: `INSP-2026-002804 closed by ${inspectors[4]?.name ?? "inspector"}.`, at: daysAgoIso(1), read: true, link: "/inspections" },
    { id: "NTF-5", severity: "HIGH", title: "Evidence integrity flag", detail: "2 evidence items require manual verification.", at: daysAgoIso(1, 3), read: false, link: "/evidence" },
  ];
  if (flagAlert) {
    notifications.push({ id: "NTF-6", severity: "CRITICAL", title: "Ground-truth score dropped", detail: `${flagAlert.instituteName}: Ground Truth Score 43/100 — potential reporting inconsistency.`, at: daysAgoIso(0, 6), read: false, link: "/institutes/INS-KA-10427" });
  }

  return {
    generatedAt: new Date(NOW).toISOString(),
    states, districts, institutes, cameras, inspectors, inspections, evidence, alerts,
    complaints, funds, beneficiaries, auditEvents, services, notifications,
  };
}

function inspectionsDonePlaceholder(r: () => number) {
  return intBetween(r, 3, 8);
}
