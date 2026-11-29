"use client";

import { useActionState, useState } from "react";
import { Button, Input, MonoUrl } from "@/components/ui";
import { firstError, folderSlugSchema, slugifyWhileTyping, toSlug } from "@/lib/validation";
import { createFolder, type CreateFolderState } from "./actions";

export function NewFolderForm({ host, username }: { host: string; username: string }) {
  const [state, formAction, pending] = useActionState<CreateFolderState, FormData>(
    createFolder,
    {},
  );
  const [slug, setSlug] = useState(state.value ?? "");
  const [touched, setTouched] = useState(false);

  // What gets submitted: the typed value without a trailing hyphen.
  const finalSlug = toSlug(slug);
  const localError = slug ? firstError(folderSlugSchema, finalSlug) : null;
  const serverError = state.error && state.value === finalSlug ? state.error : undefined;
  const error = serverError ?? (touched ? (localError ?? undefined) : undefined);

  return (
    <form action={formAction} className="flex flex-col">
      <input type="hidden" name="slug" value={finalSlug} />
      <Input
        label="Folder name"
        name="slugDraft"
        id="slug"
        prefix={`${host}/${username}/`}
        value={slug}
        // Typing "CSE 327" becomes "cse-327" as you go, so the link is always valid.
        onChange={(e) => setSlug(slugifyWhileTyping(e.target.value))}
        onBlur={() => {
          setTouched(true);
          setSlug((s) => toSlug(s));
        }}
        autoComplete="off"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={40}
        required
        autoFocus
        error={error}
        hint="Your course code works great. Lowercase letters, numbers and hyphens."
      />

      <div className="mt-8 border-[1.5px] border-ink p-4">
        <p className="font-mono text-[11px] tracking-[0.08em] text-muted">PEOPLE WILL TYPE</p>
        <p className="mt-2 text-lg">
          <MonoUrl host={host} username={username} folder={finalSlug || "…"} highlight="folder" />
        </p>
      </div>

      <Button
        type="submit"
        size="lg"
        className="mt-10 w-full justify-between"
        disabled={pending || !finalSlug || Boolean(localError)}
      >
        <span>{pending ? "Creating…" : "Create folder"}</span>
        <svg
          width="20"
          height="20"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          aria-hidden="true"
        >
          <path d="M5 12h14M13 6l6 6-6 6" />
        </svg>
      </Button>
    </form>
  );
}
