/** Tiny inline SVG icons for workspace nav (UX-K6) — no extra npm dep. */
export type NavIconId =
  | "dashboard"
  | "accounts"
  | "tickets"
  | "kanban"
  | "gmud"
  | "agent"
  | "knowledge"
  | "ai"
  | "ops-teams"
  | "ops-sectors"
  | "approver-groups"
  | "team"
  | "permissions"
  | "billing"
  | "workflows"
  | "notifications"
  | "audit"
  | "diagnostics"
  | "tenants"
  | "app-logs"
  | "more";

const stroke = {
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.75,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
};

export function NavIcon({
  id,
  className = "nx-nav-icon",
}: {
  id: NavIconId;
  className?: string;
}) {
  const common = { className, viewBox: "0 0 24 24", "aria-hidden": true as const };

  switch (id) {
    case "dashboard":
      return (
        <svg {...common}>
          <rect x="3" y="3" width="8" height="8" rx="1.5" {...stroke} />
          <rect x="13" y="3" width="8" height="5" rx="1.5" {...stroke} />
          <rect x="13" y="10" width="8" height="11" rx="1.5" {...stroke} />
          <rect x="3" y="13" width="8" height="8" rx="1.5" {...stroke} />
        </svg>
      );
    case "accounts":
      return (
        <svg {...common}>
          <circle cx="9" cy="8" r="3" {...stroke} />
          <path d="M3 19c0-2.8 2.7-5 6-5s6 2.2 6 5" {...stroke} />
          <path d="M17 11c1.7 0 3 1.1 3 2.5S18.7 16 17 16" {...stroke} />
        </svg>
      );
    case "tickets":
      return (
        <svg {...common}>
          <path
            d="M4 8a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-2a2 2 0 0 0 0-4V8Z"
            {...stroke}
          />
          <path d="M12 7v10" {...stroke} />
        </svg>
      );
    case "kanban":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="5" height="16" rx="1" {...stroke} />
          <rect x="10" y="4" width="5" height="10" rx="1" {...stroke} />
          <rect x="17" y="4" width="4" height="13" rx="1" {...stroke} />
        </svg>
      );
    case "gmud":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="3" {...stroke} />
          <path
            d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4"
            {...stroke}
          />
        </svg>
      );
    case "agent":
      return (
        <svg {...common}>
          <rect x="6" y="8" width="12" height="10" rx="2" {...stroke} />
          <circle cx="9.5" cy="13" r="1" fill="currentColor" />
          <circle cx="14.5" cy="13" r="1" fill="currentColor" />
          <path d="M12 4v4M9 18v2M15 18v2" {...stroke} />
        </svg>
      );
    case "knowledge":
      return (
        <svg {...common}>
          <path d="M4 5h7a3 3 0 0 1 3 3v11H7a3 3 0 0 0-3 3V5Z" {...stroke} />
          <path d="M20 5h-7a3 3 0 0 0-3 3v11h7a3 3 0 0 1 3 3V5Z" {...stroke} />
        </svg>
      );
    case "ai":
      return (
        <svg {...common}>
          <path d="M12 3v3M12 18v3M4.5 7.5l2.1 2.1M17.4 14.4l2.1 2.1M3 12h3M18 12h3M4.5 16.5l2.1-2.1M17.4 9.6l2.1-2.1" {...stroke} />
          <circle cx="12" cy="12" r="3.5" {...stroke} />
        </svg>
      );
    case "ops-teams":
    case "team":
      return (
        <svg {...common}>
          <circle cx="8" cy="9" r="2.5" {...stroke} />
          <circle cx="16" cy="9" r="2.5" {...stroke} />
          <path d="M3.5 18c.5-2.2 2.6-3.5 4.5-3.5s4 1.3 4.5 3.5M12 18c.5-2.2 2.6-3.5 4.5-3.5s4 1.3 4.5 3.5" {...stroke} />
        </svg>
      );
    case "ops-sectors":
      return (
        <svg {...common}>
          <path d="M4 20V9l8-5 8 5v11" {...stroke} />
          <path d="M10 20v-6h4v6" {...stroke} />
        </svg>
      );
    case "approver-groups":
      return (
        <svg {...common}>
          <path d="M12 3l7 4v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7l7-4Z" {...stroke} />
          <path d="M9 12l2 2 4-4" {...stroke} />
        </svg>
      );
    case "permissions":
      return (
        <svg {...common}>
          <rect x="5" y="11" width="14" height="9" rx="2" {...stroke} />
          <path d="M8 11V8a4 4 0 0 1 8 0v3" {...stroke} />
        </svg>
      );
    case "billing":
      return (
        <svg {...common}>
          <rect x="3" y="6" width="18" height="12" rx="2" {...stroke} />
          <path d="M3 10h18M7 14h3" {...stroke} />
        </svg>
      );
    case "workflows":
      return (
        <svg {...common}>
          <circle cx="6" cy="6" r="2" {...stroke} />
          <circle cx="18" cy="12" r="2" {...stroke} />
          <circle cx="6" cy="18" r="2" {...stroke} />
          <path d="M8 6h6a4 4 0 0 1 4 4v0M8 18h6a4 4 0 0 0 4-4v0" {...stroke} />
        </svg>
      );
    case "notifications":
      return (
        <svg {...common}>
          <path d="M6 9a6 6 0 0 1 12 0c0 7 3 7 3 7H3s3 0 3-7" {...stroke} />
          <path d="M10 19a2 2 0 0 0 4 0" {...stroke} />
        </svg>
      );
    case "audit":
      return (
        <svg {...common}>
          <path d="M8 4h8l3 3v13H5V4h3Z" {...stroke} />
          <path d="M9 11h6M9 15h4" {...stroke} />
        </svg>
      );
    case "diagnostics":
      return (
        <svg {...common}>
          <path d="M4 19h16M7 16V9M12 16V5M17 16v-4" {...stroke} />
        </svg>
      );
    case "tenants":
      return (
        <svg {...common}>
          <rect x="3" y="4" width="7" height="16" rx="1" {...stroke} />
          <rect x="14" y="8" width="7" height="12" rx="1" {...stroke} />
        </svg>
      );
    case "app-logs":
      return (
        <svg {...common}>
          <path d="M5 4h14v16H5z" {...stroke} />
          <path d="M8 8h8M8 12h8M8 16h5" {...stroke} />
        </svg>
      );
    case "more":
    default:
      return (
        <svg {...common}>
          <circle cx="6" cy="12" r="1.4" fill="currentColor" />
          <circle cx="12" cy="12" r="1.4" fill="currentColor" />
          <circle cx="18" cy="12" r="1.4" fill="currentColor" />
        </svg>
      );
  }
}

export const NAV_ICON_BY_TAB: Record<string, NavIconId> = {
  dashboard: "dashboard",
  accounts: "accounts",
  tickets: "tickets",
  kanban: "kanban",
  gmud: "gmud",
  agent: "agent",
  knowledge: "knowledge",
  ai: "ai",
  "ops-teams": "ops-teams",
  "ops-sectors": "ops-sectors",
  "approver-groups": "approver-groups",
  team: "team",
  permissions: "permissions",
  billing: "billing",
  workflows: "workflows",
  notifications: "notifications",
  audit: "audit",
  diagnostics: "diagnostics",
  tenants: "tenants",
  "app-logs": "app-logs",
};
