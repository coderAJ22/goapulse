import { ModuleShell } from "@/components/shared/module-shell";

export default function FieldPage() {
  return (
    <ModuleShell
      activePath="/field"
      title="PlacePulse Field"
      subtitle="Mobile-first workspace for field workers to view assigned tasks, update operational status, and submit completion evidence."
      owner="Member 3 — Command & Field"
      branch="feat/command-field"
      ownedPaths={[
        "app/field/**",
        "components/field/**",
        "app/api/tasks/**",
        "app/api/evidence/**",
      ]}
      nextSteps={[
        "Mobile-friendly assigned task queue filtered by authenticated worker",
        "One-tap status updates (accepted → in_progress → submitted)",
        "Photo/note evidence upload to Supabase Storage (task-evidence bucket)",
        "Clear offline/error states and large touch targets",
      ]}
    />
  );
}
