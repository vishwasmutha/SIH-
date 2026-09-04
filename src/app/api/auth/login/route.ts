import { NextResponse } from "next/server";
import type { DemoUser, UserRole } from "@/lib/types";

export const dynamic = "force-dynamic";

const ACCOUNTS: Record<string, DemoUser> = {
  national: {
    id: "USR-NAT-001", name: "Dr. A. Raghavan, IAS", role: "NATIONAL_ADMIN", roleLabel: "National Admin",
    designation: "Joint Secretary (Monitoring & Evaluation)", employeeCode: "MoSJE-JS-1042",
    scope: { states: "ALL", districts: "ALL" },
  },
  state: {
    id: "USR-STA-014", name: "S. Meenakshi, IAS", role: "STATE_OFFICIAL", roleLabel: "State Officer",
    designation: "Director, Social Welfare — Karnataka", employeeCode: "KA-DIR-0231",
    scope: { states: ["KA"], districts: "ALL" },
  },
  district: {
    id: "USR-DIS-088", name: "R. Deshmukh", role: "DISTRICT_OFFICIAL", roleLabel: "District Officer",
    designation: "District Social Welfare Officer — Pune", employeeCode: "MH-PUN-0117",
    scope: { states: ["MH"], districts: ["MH-D02"] },
  },
  inspection: {
    id: "USR-INS-221", name: "K. Balan", role: "INSPECTION_OFFICER", roleLabel: "Inspection Officer",
    designation: "Regional Inspection Officer — South Zone", employeeCode: "RO-SZ-0663",
    scope: { states: ["KA", "TN", "KL", "AP", "TG"], districts: "ALL" },
  },
  auditor: {
    id: "USR-AUD-007", name: "N. Farooqi, ICAS", role: "AUDITOR", roleLabel: "Auditor",
    designation: "Deputy Accountant General (Audit)", employeeCode: "AG-AUD-0092",
    scope: { states: "ALL", districts: "ALL" },
  },
};

export async function GET() {
  return NextResponse.json({
    demoMode: true,
    accounts: Object.entries(ACCOUNTS).map(([key, value]) => ({ key, ...value, passwordHint: "demo" })),
    note: "Demonstration environment — no real authentication is performed. Production deployment integrates Parichay SSO / M-parichay MFA.",
  });
}

export async function POST(request: Request) {
  const body = (await request.json()) as { account?: string; role?: UserRole };
  const key = body.account ?? "national";
  const user = ACCOUNTS[key] ?? ACCOUNTS.national;
  return NextResponse.json({
    ok: true,
    token: `demo.${Buffer.from(user.id).toString("base64")}`,
    user,
    permissions: permissionsFor(user.role),
    sessionExpiresInSeconds: 60 * 60 * 8,
  });
}

function permissionsFor(role: UserRole) {
  const base = ["read:dashboard", "read:map", "read:institutes", "read:inspections", "read:risk", "read:alerts"];
  switch (role) {
    case "NATIONAL_ADMIN": return [...base, "write:assign_inspection", "write:alerts", "read:evidence_full", "read:funds", "read:audit", "write:reports", "read:assistant"];
    case "STATE_OFFICIAL": return [...base, "write:assign_inspection", "write:alerts", "read:evidence_state", "read:funds_state", "read:assistant"];
    case "DISTRICT_OFFICIAL": return [...base, "write:assign_inspection", "read:evidence_district"];
    case "INSPECTION_OFFICER": return [...base, "write:inspection_status", "write:evidence", "read:evidence_assigned"];
    case "AUDITOR": return [...base, "read:evidence_full", "read:audit", "read:funds", "read:reports"];
    default: return base;
  }
}
