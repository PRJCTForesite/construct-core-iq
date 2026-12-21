import { useCallback, useState, type FormEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { authService } from "@/lib/services/authService";
import { afterSignIn, liveRegister, type LiveSession, type StepReply } from "@/lib/services/liveAuth";
import { isEmail, newPasswordIssue } from "@/lib/services/signInSteps";
import { SignInSteps } from "./SignInSteps";

const STAGES = ["Create account", "Verify and protect", "Create your company", "Choose your plan"];
/** Where the sign-in steps hand over: company set-up for new people, otherwise the dashboard. */
export function useAfterSignIn() {
  const navigate = useNavigate();
  return useCallback((session: LiveSession) => { void navigate({ to: afterSignIn(session) === "dashboard" ? "/app" : "/login/workspaces" }); }, [navigate]);
}

/** Real account creation: POST /auth/register, then the same steps as sign-in. */
export function LiveSignUp() {
  const done = useAfterSignIn();
  const [fields, setFields] = useState({ first: "", last: "", email: "", mobile: "", password: "", confirm: "" });
  const [steps, setSteps] = useState<StepReply | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const restart = useCallback((message: string) => { setSteps(null); setError(message); }, []);
  const exists = Boolean(error && /already exists|already registered/i.test(error));
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const issue = !fields.first.trim() || !fields.last.trim() ? "Enter your first and last name." : !isEmail(fields.email) ? "Enter a valid work email address." : newPasswordIssue(fields.password, fields.confirm);
    setError(issue); if (issue) return;
    setBusy(true);
    try {
      authService.logout();
      const phone = fields.mobile.trim();
      const reply = await liveRegister({ email: fields.email.trim(), password: fields.password, first_name: fields.first.trim(), last_name: fields.last.trim(), ...(phone ? { phone } : {}) });
      setFields(previous => ({ ...previous, password: "", confirm: "" }));
      setSteps(reply);
    } catch (cause) { setError(cause instanceof Error && cause.message ? cause.message : "The account could not be created. Please try again."); }
    finally { setBusy(false); }
  }
  const field = (key: keyof typeof fields, label: string, type = "text", autoComplete = "off") => <div className="space-y-2"><Label htmlFor={`signup-${key}`}>{label}</Label><Input id={`signup-${key}`} type={type} autoComplete={autoComplete} value={fields[key]} onChange={event => setFields(previous => ({ ...previous, [key]: event.target.value }))} className="h-10" /></div>;
  return <>
    <Button asChild variant="ghost" size="sm"><Link to="/login"><ArrowLeft /> Sign In</Link></Button>
    <ol className="mt-6 grid grid-cols-2 gap-3 border-y border-border py-5 sm:grid-cols-4" aria-label="Set-up progress">{STAGES.map((label, index) => { const current = steps ? 1 : 0; return <li key={label} aria-current={index === current ? "step" : undefined} className="flex items-center gap-2"><span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs ${index <= current ? "bg-azure text-azure-foreground" : "bg-muted text-muted-foreground"}`}>{index + 1}</span><span className="text-xs font-medium">{label}</span></li>; })}</ol>
    <div className="mt-8">{steps ? <SignInSteps initial={steps} onDone={done} onRestart={restart} /> : <form onSubmit={submit} noValidate className="mx-auto max-w-2xl">
      <p className="text-xs font-semibold uppercase text-azure">Start your Foresite trial</p>
      <h1 className="mt-3 text-3xl font-semibold">Create your account</h1>
      <p className="mt-3 text-sm text-muted-foreground">One account. Your company. Everyone connected.</p>
      <div className="mt-6 grid gap-5 sm:grid-cols-2">{field("first", "First name", "text", "given-name")}{field("last", "Last name", "text", "family-name")}{field("email", "Work email", "email", "email")}{field("mobile", "Mobile (optional)", "tel", "tel")}{field("password", "Password", "password", "new-password")}{field("confirm", "Confirm password", "password", "new-password")}</div>
      <p className="mt-3 text-xs text-muted-foreground">At least 8 characters. We'll confirm your email and mobile next.</p>
      {error && <p role="alert" className="mt-4 text-sm text-destructive">{error}{exists && <> <Link to="/login" className="font-medium text-azure underline">Sign in instead</Link></>}</p>}
      <Button type="submit" disabled={busy} className="mt-6 bg-azure text-azure-foreground hover:bg-azure/90">{busy ? "Creating account…" : "Create account"} <ArrowRight /></Button>
    </form>}</div>
  </>;
}
