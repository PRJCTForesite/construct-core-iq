import { PanelSkeleton } from "@/components/app/PageSkeleton";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Pill } from "@/components/app/primitives";
import { liveClient } from "@/lib/services/liveClient";
import { codeError, METHOD_NAME, type CodeError, type MfaMethod } from "@/lib/services/signInSteps";
import { CodeForm, MethodCards, RecoveryCodes, TotpSetup } from "./SignInSteps";

type Security = { email?: string | null; email_verified?: boolean | null; phone?: string | null; phone_verified?: boolean | null; mfa_method?: string | null; recovery_codes_left?: number | null };
type TotpReply = Security & { next_step?: string | null; secret?: string | null; otpauth_uri?: string | null; recovery_codes?: string[] | null; sent_to?: string | null };
type Stage =
  | { name: "idle" }
  | { name: "method" } | { name: "totp"; secret: string; uri: string }
  | { name: "new-codes" } | { name: "codes"; codes: string[] }
  | { name: "phone" } | { name: "phone-code"; sentTo: string };

/** Settings > Account security: sign-in code method, recovery codes and mobile number. Every change asks for the password. */
export function AccountSecurity() {
  const [summary, setSummary] = useState<Security | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [stage, setStage] = useState<Stage>({ name: "idle" });
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CodeError | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const load = useCallback(() => { liveClient().get<Security>("/me/security").then(value => { setSummary(value ?? {}); setLoadError(null); }, cause => setLoadError(codeError(cause).message)); }, []);
  useEffect(load, [load]);
  const open = (next: Stage) => { setStage(next); setError(null); setNotice(null); setPassword(""); };
  const finish = (message: string) => { setStage({ name: "idle" }); setPassword(""); setPhone(""); setNotice(message); load(); };
  async function run<T>(call: () => Promise<T>, then: (reply: T) => void) {
    if (busy) return;
    setBusy(true); setError(null);
    try { then(await call()); } catch (cause) { setError(codeError(cause)); } finally { setBusy(false); }
  }
  const chooseMethod = (method: MfaMethod) => {
    if (!password) { setError({ ...codeError(new Error("Enter your password first.")) }); return; }
    void run(() => liveClient().post<TotpReply>("/me/security/mfa", { password, method }), reply => {
      if (reply?.next_step === "confirm_totp") setStage({ name: "totp", secret: reply.secret ?? "", uri: reply.otpauth_uri ?? "" });
      else finish(`You'll now get sign-in codes by ${method === "sms" ? "text message" : "email"}.`);
      setPassword("");
    });
  };
  const passwordBox = <div className="space-y-2"><Label htmlFor="security-password">Your password</Label><Input id="security-password" type="password" autoComplete="current-password" value={password} onChange={event => setPassword(event.target.value)} className="h-10" /></div>;
  const problem = error && <p role="alert" className="text-sm text-destructive">{error.message}</p>;
  const cancel = <Button type="button" variant="ghost" onClick={() => open({ name: "idle" })}>Cancel</Button>;
  const form = (onSubmit: () => void, children: ReactNode) => <form noValidate className="space-y-4" onSubmit={(event: FormEvent) => { event.preventDefault(); onSubmit(); }}>{children}</form>;

  if (loadError) return <p role="alert" className="text-sm text-destructive">{loadError} <Button variant="link" className="h-auto px-0" onClick={load}>Try again</Button></p>;
  if (!summary) return <PanelSkeleton lines={6} label="Loading your security settings" />;
  const totp = summary.mfa_method === "totp";
  const row = (label: string, value: ReactNode, verified?: boolean | null) => <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border py-3"><dt className="text-sm text-muted-foreground">{label}</dt><dd className="flex items-center gap-2 text-sm font-medium">{value}{verified === undefined || verified === null ? null : <Pill tone={verified ? "good" : "muted"}>{verified ? "Verified" : "Not verified"}</Pill>}</dd></div>;
  return <div className="space-y-6">
    <h2 className="font-semibold">Account security</h2>
    <dl>
      {row("Email", summary.email || "Not set", summary.email_verified)}
      {row("Mobile", summary.phone || "Not set", summary.phone ? summary.phone_verified : null)}
      {row("Sign-in codes", METHOD_NAME[summary.mfa_method ?? ""] ?? "Not set up")}
      {totp && row("Recovery codes left", String(summary.recovery_codes_left ?? 0))}
    </dl>
    {notice && <p role="status" className="rounded-md border border-border bg-surface px-3 py-2 text-sm">{notice}</p>}
    {stage.name === "idle" && <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => open({ name: "method" })}>Change sign-in code method</Button><Button variant="outline" onClick={() => open({ name: "phone" })}>Change mobile</Button>{totp && <Button variant="outline" onClick={() => open({ name: "new-codes" })}>New recovery codes</Button>}</div>}
    {stage.name === "method" && <section aria-label="Change sign-in code method" className="space-y-4 rounded-lg border border-border p-4">{passwordBox}<MethodCards busy={busy} current={summary.mfa_method} onChoose={chooseMethod} />{problem}{cancel}</section>}
    {stage.name === "totp" && <section aria-label="Set up your authenticator app" className="space-y-4 rounded-lg border border-border p-4 text-sm"><TotpSetup secret={stage.secret} uri={stage.uri} busy={busy} error={error} onSubmit={code => void run(() => liveClient().post<TotpReply>("/me/security/mfa/totp/confirm", { code }), reply => setStage({ name: "codes", codes: reply?.recovery_codes ?? [] }))} />{cancel}</section>}
    {stage.name === "new-codes" && <section aria-label="New recovery codes" className="rounded-lg border border-border p-4">{form(() => void run(() => liveClient().post<TotpReply>("/me/security/recovery-codes", { password }), reply => { setPassword(""); setStage({ name: "codes", codes: reply?.recovery_codes ?? [] }); }), <><p className="text-sm text-muted-foreground">New codes replace your old ones straight away.</p>{passwordBox}{problem}<div className="flex gap-2"><Button type="submit" disabled={busy || !password}>{busy ? "Working…" : "Make new codes"}</Button>{cancel}</div></>)}</section>}
    {stage.name === "codes" && <section aria-label="Save your recovery codes" className="space-y-4 rounded-lg border border-border p-4 text-sm"><h3 className="font-semibold">Save your recovery codes</h3><RecoveryCodes codes={stage.codes} onContinue={() => finish("Your account security is up to date.")} /></section>}
    {stage.name === "phone" && <section aria-label="Change mobile" className="rounded-lg border border-border p-4">{form(() => void run(() => liveClient().post<TotpReply>("/me/security/phone", { password, phone: phone.trim() }), reply => { setPassword(""); setStage({ name: "phone-code", sentTo: reply?.sent_to ?? phone.trim() }); }), <>{passwordBox}<div className="space-y-2"><Label htmlFor="security-phone">New Australian mobile number</Label><Input id="security-phone" type="tel" autoComplete="tel" placeholder="04xx xxx xxx" value={phone} onChange={event => setPhone(event.target.value)} className="h-10" /></div>{problem}<div className="flex gap-2"><Button type="submit" disabled={busy || !password || !phone.trim()}>{busy ? "Sending…" : "Send code"}</Button>{cancel}</div></>)}</section>}
    {stage.name === "phone-code" && <section aria-label="Confirm your mobile" className="space-y-4 rounded-lg border border-border p-4 text-sm"><p className="text-muted-foreground">We sent a code to <span className="font-medium text-foreground">{stage.sentTo}</span>.</p><CodeForm label="6-digit code" busy={busy} error={error} onSubmit={code => void run(() => liveClient().post<unknown>("/me/security/phone/verify", { code }), () => finish("Your mobile number has been changed."))} />{cancel}</section>}
  </div>;
}
