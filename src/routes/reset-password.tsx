import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { Lock } from "lucide-react";
import { AccessLayout } from "@/components/access/AccessLayout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { isApiErrorCode } from "@/lib/api/apiClient";
import { codeError, createStepsApi, newPasswordIssue } from "@/lib/services/signInSteps";

export const Route = createFileRoute("/reset-password")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { token?: string } => (typeof search["token"] === "string" && search["token"] ? { token: search["token"].slice(0, 500) } : {}),
  head: () => ({ meta: [{ title: "Choose a new password — Foresite" }, { name: "description", content: "Set a new password for your Foresite account." }, { property: "og:title", content: "Choose a new password — Foresite" }, { property: "og:description", content: "Set a new password for your Foresite account." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ResetPasswordPage,
});
const RESET_DONE = "Password changed. Sign in with your new password.";
function ResetPasswordPage() {
  const { token } = Route.useSearch();
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  const [done, setDone] = useState(false);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !token) return;
    const issue = newPasswordIssue(password, confirm);
    setError(issue); if (issue) return;
    setBusy(true);
    try {
      await createStepsApi().resetPassword(token, password);
      setPassword(""); setConfirm(""); setDone(true);
      window.setTimeout(() => void navigate({ to: "/login" }), 2500);
    } catch (cause) {
      setInvalid(isApiErrorCode(cause, 400, "reset_link_invalid"));
      setError(codeError(cause).message || "Your password could not be changed. Please try again.");
    } finally { setBusy(false); }
  }
  const requestNew = <Link to="/login/forgot" className="font-medium text-azure underline">Request a new link</Link>;
  return <AccessLayout><section aria-labelledby="reset-title" className="mx-auto max-w-md rounded-lg border border-border bg-card p-6 sm:p-8">
    <span className="flex h-10 w-10 items-center justify-center rounded-md bg-azure/10 text-azure"><Lock className="h-5 w-5" /></span>
    <h1 id="reset-title" className="mt-4 text-2xl font-semibold">Choose a new password</h1>
    {done ? <><p role="status" className="mt-3 text-sm">{RESET_DONE}</p><Button asChild className="mt-5 bg-azure text-azure-foreground hover:bg-azure/90"><Link to="/login">Go to sign in</Link></Button></>
      : !token ? <p role="alert" className="mt-3 text-sm">This reset link is missing its code. {requestNew}.</p>
      : <form onSubmit={submit} noValidate className="mt-3 space-y-3">
        <Label htmlFor="reset-password">New password</Label>
        <Input id="reset-password" type="password" autoComplete="new-password" autoFocus value={password} onChange={event => setPassword(event.target.value)} className="h-10" />
        <Label htmlFor="reset-confirm">Confirm new password</Label>
        <Input id="reset-confirm" type="password" autoComplete="new-password" value={confirm} onChange={event => setConfirm(event.target.value)} className="h-10" />
        <p className="text-xs text-muted-foreground">At least 8 characters.</p>
        {error && <p role="alert" className="text-sm text-destructive">{error}{invalid && <> {requestNew}.</>}</p>}
        <Button type="submit" disabled={busy} className="bg-azure text-azure-foreground hover:bg-azure/90">{busy ? "Saving…" : "Change password"}</Button>
      </form>}
  </section></AccessLayout>;
}
