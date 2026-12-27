import { ModuleShell } from "@/components/shared/module-shell";

export default function CommandPage() {
  return (
    <ModuleShell
      activePath="/command"
      title="PlacePulse Command"
      subtitle="Authority operations dashboard for monitoring destination pressure, triaging reported incidents, dispatching field tasks, and reviewing analytics."
      owner="Member 3 — Command & Field"
      branch="feat/command-field"
      ownedPaths={[
        "app/command/**",
        "components/command/**",
        "app/api/incidents/**",
        "app/api/tasks/**",
        "app/api/evidence/**",
      ]}
      nextSteps={[
        "Role-gated KPI overview connected to /api/analytics/overview",
        "Zone pressure breakdown chart using Recharts",
        "Incident triage queue with status timeline (incident_updates)",
        "Task assignment modal dispatching work to PlacePulse Field",
        "Evidence review & verification workflow",
      ]}
    />
  );
}
