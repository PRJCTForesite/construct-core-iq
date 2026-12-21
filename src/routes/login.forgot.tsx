import { createFileRoute, Link } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { ArrowLeft, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { codeError, createStepsApi, isEmail } from "@/lib/services/signInSteps";

export const Route = createFileRoute("/login/forgot")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "Forgot password — Foresite" }, { name: "description", content: "Request a link to reset your Foresite account password." }, { property: "og:title", content: "Forgot password — Foresite" }, { property: "og:description", content: "Request a link to reset your Foresite account password." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }, { name: "robots", content: "noindex" }] }),
  component: ForgotPasswordPage,
});
const SENT = "If an account exists for that email, we've sent a reset link.";
function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    if (!isEmail(email)) { setError("Enter a valid email address."); return; }
    setBusy(true); setError(null);
    try { const reply = await createStepsApi().forgotPassword(email.trim()); setSent(typeof reply?.message === "string" && reply.message.trim() ? reply.message : SENT); }
    catch (cause) { setError(codeError(cause).message || "We couldn't send the link just now. Try again shortly."); }
    finally { setBusy(false); }
  }
  return <section aria-labelledby="forgot-title" className="mx-auto max-w-md rounded-lg border border-border bg-card p-6 sm:p-8">
    <span className="flex h-10 w-10 items-center justify-center rounded-md bg-azure/10 text-azure"><Mail className="h-5 w-5" /></span>
    <h1 id="forgot-title" className="mt-4 text-2xl font-semibold">Forgot your password?</h1>
    {sent ? <p role="status" className="mt-3 text-sm">{sent}</p> : <form onSubmit={submit} noValidate className="mt-3 space-y-3">
      <p className="text-sm text-muted-foreground">Enter your account email and we'll send a link to choose a new password.</p>
      <Label htmlFor="forgot-email">Email</Label>
      <Input id="forgot-email" type="email" autoComplete="username" autoFocus value={email} onChange={event => setEmail(event.target.value)} aria-invalid={Boolean(error)} className="h-10" />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={busy} className="bg-azure text-azure-foreground hover:bg-azure/90">{busy ? "Sending…" : "Send reset link"}</Button>
    </form>}
    <Button asChild variant="ghost" size="sm" className="mt-6"><Link to="/login"><ArrowLeft /> Back to sign in</Link></Button>
  </section>;
}
