import { isLocalDemoMode, LOCAL_DEMO_AUTHORITY_ID } from "@/lib/demo/local-store";
import { requireAuth } from "@/lib/supabase/auth";
import { Command } from "@/components/command/command";
import { Access } from "@/components/command/access";

export const dynamic = "force-dynamic";

export const metadata = { title: "Command" };

export default async function CommandPage() {
  if (isLocalDemoMode()) {
    return (
      <Command
        name="Demo Authority (Local mode)"
        assignedDestination={null}
        localDemo
        demoActorId={LOCAL_DEMO_AUTHORITY_ID}
      />
    );
  }
  const auth = await requireAuth();
  if (!auth.ok || !auth.profile || !["authority", "admin"].includes(auth.role)) {
    return <Access module="Command" status={auth.ok ? 403 : auth.response.status} />;
  }
  return (
    <Command
      name={auth.profile.full_name || auth.profile.email}
      assignedDestination={auth.profile.assigned_destination_id}
    />
  );
}
