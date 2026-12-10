export type Severity = "ok" | "warning" | "error";

export interface HealthCheck {
  id: string;
  area: "privacy" | "ai" | "data";
  severity: Severity;
  title: string;
  detail: string;
  fix?: string;
}

export interface HealthReport {
  checks: HealthCheck[];
  counts: Record<Severity, number>;
  checkedAt: string;
}
