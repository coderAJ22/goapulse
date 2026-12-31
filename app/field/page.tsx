import { isLocalDemoMode } from "@/lib/demo/local-store";
import { requireAuth } from "@/lib/supabase/auth";
import { requirePageAccess } from "@/lib/supabase/page-guard";
import { Access } from "@/components/command/access";
import { Field } from "@/components/field/field";

export const dynamic = "force-dynamic";

export const metadata = { title: "Field" };

export default async function FieldPage() {
  const profile = await requirePageAccess("/field", ["field_worker", "admin"]);
  if (isLocalDemoMode()) {
    return <Field name={profile.full_name || profile.email} localDemo />;
  }
  const auth = await requireAuth();
  if (!auth.ok || !auth.profile || auth.role !== "field_worker") {
    return <Access module="Field" status={auth.ok ? 403 : auth.response.status} />;
  }
  return <Field name={auth.profile.full_name || auth.profile.email} />;
}
