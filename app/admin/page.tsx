import { redirect } from "next/navigation";
import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { adminAccess, snapshot } from "@/lib/administration/server";
import { SiteHeader } from "@/components/shared/site-header";
import { SignOut } from "@/components/command/sign-out";
import { AdminPortal } from "@/components/admin/portal";
import "./admin.css";

export const metadata = { title: "Admin portal", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const access = await adminAccess();
  if (!access.ok && access.response.status === 401) redirect("/login?next=/admin");
  const blocked = !access.ok && access.response.status === 403;
  const data = access.ok ? await snapshot(access.session).catch(() => null) : null;
  if (!data)
    return (
      <div className="coastal pp-login">
        <SiteHeader />
        <main className="pp-wrap pp-signin">
          <div className="pp-welcome">
            <h1>
              Admin <span>portal</span>
            </h1>
          </div>
          <div className="pp-panel space-y-4 p-8">
            <ShieldAlert size={32} color="#055bd8" />
            <h2 className="text-2xl font-bold">
              {blocked ? "Administrator access required" : "Administration unavailable"}
            </h2>
            <p>
              {blocked
                ? "Sign in with an administrator account to manage PlacePulse."
                : "The administration service could not connect. Check the platform configuration and try again."}
            </p>
            <Link href="/" className="pp-cta">
              Return home
            </Link>
            {blocked && <SignOut />}
          </div>
        </main>
      </div>
    );
  return <AdminPortal initial={data} />;
}
