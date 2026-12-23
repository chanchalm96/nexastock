import { trMap } from "./i18n";
import type { Role } from "@/db/schema";

// কোন রোল কী করতে পারে
const RULES = {
  sell: ["owner", "manager", "staff"],
  collectDue: ["owner", "manager", "staff"],
  viewProducts: ["owner", "manager", "staff"],
  editProducts: ["owner", "manager"],
  viewCost: ["owner", "manager"], // কেনা দাম ও লাভ দেখা
  purchase: ["owner", "manager"],
  expense: ["owner", "manager"],
  reports: ["owner", "manager"],
  editParties: ["owner", "manager", "staff"],
  deleteRecords: ["owner"],
  settings: ["owner", "manager"],
  users: ["owner"],
  subscription: ["owner"],
} as const satisfies Record<string, readonly Role[]>;

export type Action = keyof typeof RULES;

export function can(role: Role, action: Action): boolean {
  return (RULES[action] as readonly Role[]).includes(role);
}

export const ROLE_LABELS: Record<Role, string> = trMap({
  owner: "মালিক",
  manager: "ম্যানেজার",
  staff: "কর্মচারী",
})
