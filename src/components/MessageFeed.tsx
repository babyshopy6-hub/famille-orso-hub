import { useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export type FeedMessage = {
  id: string;
  title: string | null;
  body: string;
  author: string;
  date: string;
};

export function MessageComposer({
  onSubmit,
  busy,
  label = "Partager un message",
}: {
  onSubmit: (title: string, body: string) => Promise<boolean | void>;
  busy?: boolean;
  label?: string;
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    const ok = await onSubmit(title.trim(), body.trim());
    if (ok !== false) {
      setTitle("");
      setBody("");
    }
  }

  return (
    <form onSubmit={submit} className="card-soft mb-6 space-y-3 p-5">
      <div className="space-y-1.5">
        <Label htmlFor="msg-title">Titre (facultatif)</Label>
        <Input
          id="msg-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Une bonne nouvelle ?"
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="msg-body">{label}</Label>
        <Textarea
          id="msg-body"
          rows={3}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="Écrivez à la famille…"
          required
        />
      </div>
      <Button type="submit" className="rounded-full" disabled={busy}>
        Publier
      </Button>
    </form>
  );
}

export function MessageFeed({
  messages,
  renderAction,
  empty = "Aucun message pour le moment.",
}: {
  messages: FeedMessage[];
  renderAction?: (message: FeedMessage) => ReactNode;
  empty?: string;
}) {
  if (!messages.length) {
    return <p className="text-sm text-muted-foreground">{empty}</p>;
  }
  return (
    <div className="space-y-4">
      {messages.map((m) => (
        <article key={m.id} className="card-soft p-5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              {m.title ? <h2 className="font-display text-lg">{m.title}</h2> : null}
              <p className="text-xs text-muted-foreground">
                {m.author} · {m.date}
              </p>
            </div>
            {renderAction?.(m)}
          </div>
          <p className="mt-3 whitespace-pre-line text-sm leading-relaxed">{m.body}</p>
        </article>
      ))}
    </div>
  );
}
