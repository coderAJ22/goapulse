import { useState, type FormEvent } from "react";
import { Camera, Check, Play, Send } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { formatTimestamp } from "@/lib/utils/format";
import { Button } from "@/components/shared/ui/button";
import { Card } from "@/components/shared/ui/card";
import { api, control, useAction } from "@/components/command/client";
import { EvidenceItem, TaskLocation, useTask } from "@/components/command/evidence";
import { Notice, Source, State } from "@/components/command/ui";
import { currentEvidence } from "@/app/api/tasks/_lib/workflow";
import type { TaskStatus, Zone } from "@/types/database";

const extensions: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
};

async function upload(id: string, file: File) {
  const client = createClient();
  if (!extensions[file.type] || file.size > 5 * 1024 * 1024)
    throw new Error("Choose a JPEG, PNG or WebP photo up to 5 MB.");
  const {
    data: { user },
  } = await client.auth.getUser();
  if (!user) throw new Error("Please sign in again.");
  const path = [user.id, id, crypto.randomUUID() + "." + extensions[file.type]].join("/");
  const bucket = client.storage.from("task-evidence");
  const { error } = await bucket.upload(path, file, { contentType: file.type, upsert: false });
  if (error) throw new Error("Photo upload failed. Check your connection and storage access.");
  return path;
}

export function Assignment({
  localDemo,
  id,
  zones,
  refresh,
  offline,
}: {
  localDemo: boolean;
  id: string;
  zones: Zone[];
  refresh: () => void;
  offline: boolean;
}) {
  const [version, setVersion] = useState(0);
  const [notes, setNotes] = useState("");
  const [file, setFile] = useState<File>();
  const { data, error, loading } = useTask(id, version);
  const { run, error: saveError, busy } = useAction();
  const reload = () => setVersion((v) => v + 1);
  if (!data) return error ? <Notice error={error} retry={reload} /> : <p>Loading task…</p>;
  const { task: t, incident, evidence } = data;
  const disabled = offline || busy || loading;
  const staged = currentEvidence(t, evidence).some((e) => e.verified === null);
  async function transition(status: TaskStatus) {
    await api("/api/tasks/" + id, "PATCH", { status });
    reload();
    refresh();
  }
  function complete(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    run(async () => {
      if (file || notes.trim()) {
        const path = file ? await upload(id, file) : undefined;
        try {
          await api("/api/tasks/" + id + "/evidence", "POST", {
            evidence_type: path ? "photo" : "note",
            media_url: path,
            notes: notes.trim() || undefined,
          });
        } catch (err) {
          // Never remove a potentially saved photo on an ambiguous transport failure.
          reload();
          throw err;
        }
        setNotes("");
        setFile(undefined);
        form.reset();
        reload();
      }
      await transition("submitted");
    });
  }

  return (
    <>
      <div className="flex items-center gap-2">
        <State value={t.status} />
        <State value={t.priority} />
        {t.is_demo && "Demo data"}
      </div>
      <h3 className="text-xl font-semibold">{t.title}</h3>
      {t.due_at && (
        <p className="font-medium text-muted-foreground">Due {formatTimestamp(t.due_at)}</p>
      )}
      <p className="whitespace-pre-wrap text-base leading-6">{t.instructions}</p>
      <TaskLocation detail={data} zones={zones} />
      {incident && (
        <details className="border-y">
          <summary className="cursor-pointer py-4 font-medium">Linked report</summary>
          <div className="space-y-2 pb-4">
            <p className="font-medium">{incident.title}</p>
            <Source item={incident} />
            <p>{incident.description}</p>
          </div>
        </details>
      )}
      {offline && (
        <p role="alert">
          Reconnect to save changes. Your entries will remain here while this form stays open.
        </p>
      )}
      <Notice error={error || saveError} retry={reload} />
      {t.status === "pending" && (
        <Button
          size="lg"
          disabled={disabled}
          className="w-full"
          onClick={() => run(() => transition("accepted"))}
        >
          <Check size={18} />
          Accept assignment
        </Button>
      )}
      {["accepted", "reopened"].includes(t.status) && (
        <Button
          size="lg"
          disabled={disabled}
          className="w-full"
          onClick={() => run(() => transition("in_progress"))}
        >
          <Play size={18} />
          {t.status === "reopened" ? "Resume work" : "Start work"}
        </Button>
      )}
      {t.status === "in_progress" && (
        <form onSubmit={complete} className="space-y-4">
          <label className="block font-medium">
            Completion notes
            <textarea
              rows={4}
              className={control + " mt-2 text-base"}
              maxLength={4000}
              placeholder="Describe the work completed"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </label>
          {!localDemo && (
            <label className="block font-medium">
              <span className="flex items-center gap-2">
                <Camera size={17} />
                Evidence photo
              </span>
              <input
                className="my-2 block min-h-11 w-full rounded-md border bg-white file:mr-3 file:min-h-11 file:bg-surface-muted file:px-3"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={(e) => setFile(e.target.files?.[0])}
              />
              <span className="text-xs font-normal text-muted-foreground">
                JPEG, PNG or WebP up to 5 MB
              </span>
            </label>
          )}
          {staged ? (
            <p>Evidence saved. Submit it for review or add more details.</p>
          ) : (
            <p>
              {localDemo
                ? "Add notes to complete the demo task. Photo uploads require a connected workspace."
                : "Add notes or a photo to complete the task."}
            </p>
          )}
          <Button
            size="lg"
            className="w-full"
            disabled={disabled || (!file && !notes.trim() && !staged)}
          >
            <Send size={17} />
            {busy ? "Submitting…" : "Submit for review"}
          </Button>
        </form>
      )}
      {t.status === "submitted" && (
        <p role="status" className="rounded-md bg-teal-50 p-4 text-teal-900">
          Work submitted. Awaiting Command review.
        </p>
      )}
      {t.verified_at && <p>Verified {formatTimestamp(t.verified_at)}</p>}
      {evidence.length > 0 && <h3 className="font-semibold">Evidence & feedback</h3>}
      {evidence.map((item) => (
        <Card key={item.id} className="p-4">
          <EvidenceItem item={item} />
        </Card>
      ))}
    </>
  );
}
