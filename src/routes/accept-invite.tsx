import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useCallback, useState, type FormEvent } from "react";
import { UserPlus } from "lucide-react";
import { AccessLayout } from "@/components/access/AccessLayout";
import { useAfterSignIn } from "@/components/access/LiveSignUp";
import { SignInSteps } from "@/components/access/SignInSteps";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/lib/services/authService";
import { liveBeginSignIn, type StepReply } from "@/lib/services/liveAuth";
import { codeError, createStepsApi, newPasswordIssue } from "@/lib/services/signInSteps";

export const Route = createFileRoute("/accept-invite")({
  staticData: { sitemap: false },
  validateSearch: (search: Record<string, unknown>): { token?: string; email?: string } => ({
    ...(typeof search["token"] === "string" && search["token"] ? { token: search["token"].slice(0, 500) } : {}),
    ...(typeof search["email"] === "string" && search["email"] ? { email: search["email"].slice(0, 255) } : {}),
  }),
  head: () => ({ meta: [{ title: "Accept your invitation — Foresite" }, { name: "description", content: "Set up your Foresite account from your invitation." }, { property: "og:title", content: "Accept your invitation — Foresite" }, { property: "og:description", content: "Set up your Foresite account from your invitation." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: AcceptInvitePage,
});
function AcceptInvitePage() {
  const { token, email: invitedEmail } = Route.useSearch();
  const navigate = useNavigate();
  const done = useAfterSignIn();
  const [fields, setFields] = useState({ first: "", last: "", phone: "", password: "", confirm: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [steps, setSteps] = useState<StepReply | null>(null);
  const [accepted, setAccepted] = useState(false);
  const restart = useCallback((message: string) => { setSteps(null); setAccepted(true); setError(message); }, []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !token) return;
    const issue = !fields.first.trim() || !fields.last.trim() ? "Enter your first and last name." : newPasswordIssue(fields.password, fields.confirm);
    setError(issue); if (issue) return;
    setBusy(true);
    try {
      const phone = fields.phone.trim();
      const reply = await createStepsApi().acceptInvite({ invite_token: token, password: fields.password, first_name: fields.first.trim(), last_name: fields.last.trim(), ...(phone ? { phone } : {}) });
      if (reply?.success === false) { setError(typeof reply.message === "string" && reply.message.trim() ? reply.message : "This invitation could not be accepted."); return; }
      setAccepted(true);
      authService.logout();
      // The reply may already be the first sign-in step; otherwise sign in with the new password.
      const email = (typeof reply?.email === "string" && reply.email) || invitedEmail || "";
      const first = reply?.next_step && reply.pending_token ? reply : email ? await liveBeginSignIn(email, fields.password) : null;
      setFields(previous => ({ ...previous, password: "", confirm: "" }));
      if (first) setSteps(first); else void navigate({ to: "/login" });
    } catch (cause) { setError(codeError(cause).message || "This invitation could not be accepted. Please try again."); }
    finally { setBusy(false); }
  }
  const field = (key: keyof typeof fields, label: string, type = "text", autoComplete = "off") => <div className="space-y-2"><Label htmlFor={`invite-${key}`}>{label}</Label><Input id={`invite-${key}`} type={type} autoComplete={autoComplete} value={fields[key]} onChange={event => setFields(previous => ({ ...previous, [key]: event.target.value }))} className="h-10" /></div>;
  return <AccessLayout>{steps ? <SignInSteps initial={steps} onDone={done} onRestart={restart} /> : <section aria-labelledby="invite-title" className="mx-auto max-w-xl rounded-lg border border-border bg-card p-6 sm:p-8">
    <span className="flex h-10 w-10 items-center justify-center rounded-md bg-azure/10 text-azure"><UserPlus className="h-5 w-5" /></span>
    <h1 id="invite-title" className="mt-4 text-2xl font-semibold">Accept your invitation</h1>
    {!token ? <p role="alert" className="mt-3 text-sm">This invitation link is missing its code. Open the link from your invitation email again.</p>
      : accepted ? <><p className="mt-3 text-sm">{error ?? "Invitation accepted."} Sign in with your email and new password to finish.</p><Button asChild className="mt-5 bg-azure text-azure-foreground hover:bg-azure/90"><Link to="/login">Go to sign in</Link></Button></>
      : <form onSubmit={submit} noValidate className="mt-3">
        <p className="text-sm text-muted-foreground">Set up your account to join the project. We'll then confirm your email and mobile.</p>
        <div className="mt-5 grid gap-5 sm:grid-cols-2">{field("first", "First name", "text", "given-name")}{field("last", "Last name", "text", "family-name")}{field("phone", "Mobile (optional)", "tel", "tel")}<span className="hidden sm:block" />{field("password", "Password", "password", "new-password")}{field("confirm", "Confirm password", "password", "new-password")}</div>
        <p className="mt-3 text-xs text-muted-foreground">At least 8 characters.</p>
        {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy} className="mt-6 bg-azure text-azure-foreground hover:bg-azure/90">{busy ? "Setting up…" : "Accept invitation"}</Button>
      </form>}
  </section>}</AccessLayout>;
}
