import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Download, KeyRound, Mail, MessageSquare, ShieldCheck, Smartphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { liveFinishSignIn, type LiveSession, type StepReply } from "@/lib/services/liveAuth";
import { codeError, createStepsApi, digitsOnly, groupSecret, isMfaMethod, mergeStep, METHOD_SWITCH, recoveryCodesText, setupMethods, stepScreen, withoutRecoveryCodes, type CodeError, type MfaMethod } from "@/lib/services/signInSteps";

const azure = "bg-azure text-azure-foreground hover:bg-azure/90";
const copy = (text: string, done: string) => { void navigator.clipboard.writeText(text).then(() => toast.success(done), () => toast.error("Copy didn't work. Select the text and copy it yourself.")); };

function StepFrame({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return <section aria-labelledby="sign-in-step" className="mx-auto max-w-md rounded-lg border border-border bg-card p-6 sm:p-8">
    <span className="flex h-10 w-10 items-center justify-center rounded-md bg-azure/10 text-azure">{icon}</span>
    <h1 id="sign-in-step" className="mt-4 text-2xl font-semibold">{title}</h1>
    <div className="mt-3 space-y-4 text-sm">{children}</div>
  </section>;
}

/** One code box: numbers only (unless it is a recovery code), paste-friendly, sends itself at six digits. */
export function CodeForm({ label, numeric = true, busy, error, onSubmit, onResend, resendLabel = "Resend code", alwaysResend = false }: { label: string; numeric?: boolean; busy: boolean; error: CodeError | null; onSubmit: (code: string) => void; onResend?: (() => void) | undefined; resendLabel?: string; alwaysResend?: boolean }) {
  const [code, setCode] = useState("");
  const [wait, setWait] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (error?.clear) { setCode(""); input.current?.focus(); } if (error?.wait) setWait(error.wait); }, [error]);
  useEffect(() => { if (!wait) return; const timer = window.setTimeout(() => setWait(value => Math.max(0, value - 1)), 1000); return () => window.clearTimeout(timer); }, [wait]);
  const locked = Boolean(error?.locked);
  const ready = numeric ? code.length === 6 : code.trim().length >= 6;
  const change = (value: string) => { const next = numeric ? digitsOnly(value) : value.slice(0, 40); setCode(next); if (numeric && next.length === 6 && !busy && !locked) onSubmit(next); };
  const submit = (event: FormEvent) => { event.preventDefault(); if (ready && !busy && !locked) onSubmit(numeric ? code : code.trim()); };
  return <form onSubmit={submit} noValidate className="space-y-3">
    <Label htmlFor="step-code">{label}</Label>
    <Input ref={input} id="step-code" autoFocus value={code} onChange={event => change(event.target.value)} inputMode={numeric ? "numeric" : "text"} autoComplete="one-time-code" {...(numeric ? { pattern: "[0-9 -]*" } : {})} placeholder={numeric ? "000000" : "abcde-fghjk"} aria-invalid={Boolean(error)} aria-describedby={error ? "step-code-error" : undefined} disabled={locked} className="h-11 text-center text-lg tracking-[0.3em]" />
    {error && <p id="step-code-error" role="alert" className="text-sm text-destructive">{error.message}</p>}
    <div className="flex flex-wrap items-center gap-2">
      <Button type="submit" disabled={!ready || busy || locked} className={azure}>{busy ? "Checking…" : "Continue"}</Button>
      {onResend && (alwaysResend || error?.resend || wait > 0) && <Button type="button" variant="outline" disabled={busy || wait > 0 || locked} onClick={onResend}>{wait > 0 ? `${resendLabel} in ${wait}s` : resendLabel}</Button>}
    </div>
  </form>;
}

/** Authenticator set-up: QR code, the secret for typing in, then the first code. */
export function TotpSetup({ secret, uri, busy, error, onSubmit, onSkip }: { secret: string; uri: string; busy: boolean; error: CodeError | null; onSubmit: (code: string) => void; onSkip?: (() => void) | undefined }) {
  const grouped = groupSecret(secret);
  return <>
    <ol className="list-decimal space-y-1 pl-5 text-muted-foreground"><li>Install Google Authenticator, Microsoft Authenticator or 1Password.</li><li>Scan this code with the app.</li><li>Enter the 6-digit code it shows.</li></ol>
    {uri && <div className="flex justify-center rounded-md border border-border bg-white p-4"><QRCodeSVG value={uri} size={176} marginSize={1} title="Authenticator set-up code" /></div>}
    {grouped && <div><p className="text-xs text-muted-foreground">Can't scan? Type this key into the app instead:</p><div className="mt-1 flex flex-wrap items-center gap-2"><code className="break-all rounded-md bg-muted px-2 py-1 font-mono text-sm">{grouped}</code><Button type="button" variant="outline" size="sm" onClick={() => copy(secret, "Key copied")}><Copy /> Copy</Button></div></div>}
    <CodeForm label="6-digit code from your app" busy={busy} error={error} onSubmit={onSubmit} />
    {onSkip && <Button type="button" variant="link" className="h-auto px-0 text-azure" onClick={onSkip}>Skip, use text or email codes instead</Button>}
  </>;
}

/** New recovery codes are shown once and never stored; Continue unlocks only after the box is ticked. */
export function RecoveryCodes({ codes, onContinue }: { codes: string[]; onContinue: () => void }) {
  const [saved, setSaved] = useState(false);
  const download = () => { const url = URL.createObjectURL(new Blob([recoveryCodesText(codes)], { type: "text/plain" })); const link = document.createElement("a"); link.href = url; link.download = "foresite-recovery-codes.txt"; link.click(); URL.revokeObjectURL(url); };
  return <>
    <p className="text-muted-foreground">If you ever lose your authenticator app, one of these codes gets you back in. Each works once. We can't show them again.</p>
    <ul aria-label="Recovery codes" className="grid grid-cols-2 gap-2 rounded-md border border-border bg-muted/50 p-3 font-mono text-sm">{codes.map(code => <li key={code}>{code}</li>)}</ul>
    <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" size="sm" onClick={() => copy(codes.join("\n"), "Recovery codes copied")}><Copy /> Copy all</Button><Button type="button" variant="outline" size="sm" onClick={download}><Download /> Download .txt</Button></div>
    <label className="flex items-start gap-3"><Checkbox checked={saved} onCheckedChange={value => setSaved(value === true)} aria-label="I've saved these codes" /><span>I've saved these codes</span></label>
    <Button type="button" disabled={!saved} className={azure} onClick={onContinue}>Continue</Button>
  </>;
}

/** The three ways to get a sign-in code, as cards. */
export function MethodCards({ busy, current, offered, onChoose }: { busy: boolean; current?: string | null | undefined; offered?: readonly unknown[] | null | undefined; onChoose: (method: MfaMethod) => void }) {
  return <div className="grid gap-3">{setupMethods(offered).map(({ method, title, text, recommended }) => <article key={method} className={`rounded-lg border p-4 ${recommended ? "border-azure" : "border-border"}`}>
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{title}</h2>{recommended && <span className="rounded-md bg-azure/10 px-2 py-0.5 text-xs font-semibold text-azure">Recommended</span>}</div>
    <p className="mt-1 text-muted-foreground">{text}</p>
    <Button type="button" size="sm" variant={recommended ? "default" : "outline"} disabled={busy || current === method} className={`mt-3 ${recommended ? azure : ""}`} onClick={() => onChoose(method)}>{current === method ? "In use" : `Use ${title.replace(" (most secure)", "").toLowerCase()}`}</Button>
  </article>)}</div>;
}

/**
 * Runs the sign-in steps from a register, login or accept-invitation reply until the server answers "done".
 * The pending token lives only in this component's memory and is always the newest one.
 */
export function SignInSteps({ initial, remember = false, onDone, onRestart }: { initial: StepReply; remember?: boolean; onDone: (session: LiveSession) => void; onRestart: (message: string) => void }) {
  const [api] = useState(() => createStepsApi());
  const [reply, setReply] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<CodeError | null>(null);
  const [method, setMethod] = useState<MfaMethod>(isMfaMethod(initial.mfa_method) ? initial.mfa_method : "totp");
  const [phone, setPhone] = useState("");
  const [phoneSentTo, setPhoneSentTo] = useState<string | null>(null);
  const screen = stepScreen(reply);
  const token = reply.pending_token ?? "";

  async function run(call: () => Promise<StepReply>, after?: (next: StepReply) => void) {
    if (busy) return;
    setBusy(true); setError(null);
    try {
      const next = await call();
      const merged = mergeStep(reply, next);
      if (next?.next_step && isMfaMethod(next.mfa_method)) setMethod(next.mfa_method);
      if (next?.next_step) setPhoneSentTo(null);
      setReply(merged); after?.(next ?? {});
    } catch (cause) {
      const state = codeError(cause);
      if (state.restart) onRestart(state.message); else setError(state);
    } finally { setBusy(false); }
  }
  // "done": only now is anything stored, and only the access token.
  const finishing = useRef(false);
  useEffect(() => {
    if (screen !== "done" || !reply.access_token || finishing.current) return;
    finishing.current = true;
    liveFinishSignIn(reply.access_token, remember).then(onDone, cause => onRestart(cause instanceof Error && cause.message ? cause.message : "Sign-in could not be completed. Please sign in again."));
  }, [screen, reply.access_token, remember, onDone, onRestart]);
  useEffect(() => { if (screen === "restart") onRestart("Please sign in again to continue."); }, [screen, onRestart]);

  if (screen === "done" || screen === "restart") return <StepFrame icon={<ShieldCheck className="h-5 w-5" />} title="Signing you in…"><p className="text-muted-foreground" role="status">One moment.</p></StepFrame>;

  if (screen === "recovery_codes") return <StepFrame icon={<KeyRound className="h-5 w-5" />} title="Save your recovery codes"><RecoveryCodes codes={reply.recovery_codes ?? []} onContinue={() => setReply(withoutRecoveryCodes(reply))} /></StepFrame>;

  if (screen === "verify_email") return <StepFrame icon={<Mail className="h-5 w-5" />} title="Check your email">
    {reply.code_sent === false
      ? <p role="status">We couldn't send a code just now.</p>
      : <p className="text-muted-foreground">We sent a 6-digit code to <span className="font-medium text-foreground">{reply.sent_to || "your email address"}</span>.</p>}
    <CodeForm key="email" label="6-digit code" busy={busy} error={error} alwaysResend onSubmit={code => void run(() => api.verifyEmail(token, code))} onResend={() => void run(() => api.resendEmail(token), () => toast.success("We've sent a new code."))} />
  </StepFrame>;

  if (screen === "mfa") {
    const others = (reply.methods ?? []).filter(isMfaMethod).filter(item => item !== method);
    const switchTo = (next: MfaMethod) => { setError(null); if (next === "sms" || next === "email") void run(() => api.sendMfa(token, next), () => setMethod(next)); else setMethod(next); };
    return <StepFrame icon={<ShieldCheck className="h-5 w-5" />} title="Enter your sign-in code">
      <p className="text-muted-foreground">{method === "totp" ? "Enter the 6-digit code from your authenticator app." : method === "recovery" ? "Enter one of the recovery codes you saved. Each works once." : <>We sent a code to <span className="font-medium text-foreground">{reply.sent_to || (method === "sms" ? "your mobile" : "your email address")}</span>.</>}</p>
      <CodeForm key={method} label={method === "recovery" ? "Recovery code" : "6-digit code"} numeric={method !== "recovery"} busy={busy} error={error} onSubmit={code => void run(() => api.verifyMfa(token, method, code))} {...(method === "sms" || method === "email" ? { onResend: () => void run(() => api.sendMfa(token, method), () => toast.success("We've sent a new code.")) } : {})} />
      {others.length > 0 && <div className="flex flex-col items-start gap-1 border-t border-border pt-3">{others.map(item => <Button key={item} type="button" variant="link" className="h-auto px-0 text-azure" disabled={busy} onClick={() => switchTo(item)}>{METHOD_SWITCH[item]}</Button>)}</div>}
    </StepFrame>;
  }

  if (screen === "verify_phone") return <StepFrame icon={<Smartphone className="h-5 w-5" />} title="Add your mobile number">
    {phoneSentTo === null ? <form noValidate className="space-y-3" onSubmit={event => { event.preventDefault(); if (!phone.trim() && !reply.phone_on_file) { setError({ ...codeError(new Error("Enter an Australian mobile number (04xx xxx xxx)")) }); return; } void run(() => api.sendPhoneCode(token, phone), next => setPhoneSentTo(next.sent_to ?? phone.trim() ?? "")); }}>
      <p className="text-muted-foreground">We'll text a code to confirm it's yours.</p>
      <Label htmlFor="step-phone">Australian mobile number</Label>
      <Input id="step-phone" type="tel" inputMode="tel" autoComplete="tel" autoFocus value={phone} onChange={event => setPhone(event.target.value)} placeholder="04xx xxx xxx" aria-invalid={Boolean(error)} aria-describedby={error ? "step-phone-error" : reply.phone_on_file ? "step-phone-hint" : undefined} className="h-10" />
      {reply.phone_on_file && <p id="step-phone-hint" className="text-xs text-muted-foreground">We have {reply.phone_on_file} on file. Leave this blank to use it.</p>}
      {error && <p id="step-phone-error" role="alert" className="text-sm text-destructive">{error.message}</p>}
      <Button type="submit" disabled={busy || Boolean(error?.locked)} className={azure}>{busy ? "Sending…" : "Send code"}</Button>
    </form> : <>
      <p className="text-muted-foreground">We sent a code to <span className="font-medium text-foreground">{phoneSentTo || "your mobile"}</span>.</p>
      <CodeForm key="phone" label="6-digit code" busy={busy} error={error} alwaysResend onSubmit={code => void run(() => api.verifyPhone(token, code))} onResend={() => void run(() => api.sendPhoneCode(token, phone), () => toast.success("We've sent a new code."))} />
      <Button type="button" variant="link" className="h-auto px-0 text-azure" onClick={() => { setPhoneSentTo(null); setError(null); }}>Use a different number</Button>
    </>}
  </StepFrame>;

  if (screen === "choose_mfa") return <StepFrame icon={<ShieldCheck className="h-5 w-5" />} title="Protect your account">
    <p className="text-muted-foreground">You'll enter a code each time you sign in. You can change this later in Account security.</p>
    <MethodCards busy={busy} offered={reply.methods} onChoose={chosen => void run(() => api.chooseMfa(token, chosen))} />
    {error && <p role="alert" className="text-sm text-destructive">{error.message}</p>}
  </StepFrame>;

  return <StepFrame icon={<MessageSquare className="h-5 w-5" />} title="Set up your authenticator app">
    <TotpSetup secret={reply.secret ?? ""} uri={reply.otpauth_uri ?? ""} busy={busy} error={error} onSubmit={code => void run(() => api.confirmTotp(token, code))} onSkip={() => { setError(null); setReply({ ...reply, next_step: "choose_mfa", secret: null, otpauth_uri: null }); }} />
  </StepFrame>;
}
