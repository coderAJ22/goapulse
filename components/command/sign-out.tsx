"use client";
import { LogOut } from "lucide-react";
import { Button } from "@/components/shared/ui/button";
import { api, useAction } from "./client";
export function SignOut({ compact = false }: { compact?: boolean }) {
  const { busy, error, run } = useAction();
  return (
    <>
      <Button
        size={compact ? "icon" : "lg"}
        aria-label="Sign out"
        title="Sign out"
        variant="ghost"
        disabled={busy}
        onClick={() =>
          run(async () => {
            await api("/api/auth/signout", "POST");
            window.location.reload();
          })
        }
      >
        <LogOut size={17} />
        {!compact && "Sign out"}
      </Button>
      {error && (
        <span role="alert" className="text-xs text-red-800">
          {error}
        </span>
      )}
    </>
  );
}
