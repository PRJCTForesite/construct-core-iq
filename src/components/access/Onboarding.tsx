import { useEffect, useState, type FormEvent } from 'react';
import { PlanComparison } from "@/components/site/PlanComparison";
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowLeft, ArrowRight, Check, ShieldCheck, FlaskConical, WandSparkles, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PRICING_TIERS, money } from '@/content/pricing';
import { startDemoSession } from '@/lib/session';
import { authService } from '@/lib/services/authService';
import { liveAuthAvailable, liveCreateOrganisation, liveRegister, liveSignIn, membershipsFromMe, readLiveSession } from '@/lib/services/liveAuth';
import { accountIssue, onboardingSteps, isInvited, verificationIssue, DEMO_FORM, EMAIL_PREVIEW_CODE, SMS_PREVIEW_CODE, RESEND_SECONDS, TRIAL_DAYS, INDUSTRIES, ONBOARDING_PREVIEW_KEY, BETA_PREVIEW_KEY, type OnboardingKind } from '@/content/onboarding';

export function Onboarding({ kind, code = '', organisation = '', invitedEmail = '' }: { kind: OnboardingKind; code?: string | undefined; organisation?: string | undefined; invitedEmail?: string | undefined }) {
  const navigate = useNavigate();
  const invited = isInvited(kind);
  const steps = onboardingSteps(kind);
  const [step, setStep] = useState(0);
  const [fields, setFields] = useState({ ...DEMO_FORM, first: '', last: '', company: organisation, email: invitedEmail, mobile: '', password: '', confirm: '', code, abn: '', address: '', contact: '', employees: '', licence: '', whiteCard: '', category: '', regions: '', liability: '' });
  const [plan, setPlan] = useState('professional');
  const [emailCode, setEmailCode] = useState('');
  const [smsCode, setSmsCode] = useState('');
  const [waiting, setWaiting] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [payment, setPayment] = useState(false);
  const [billingAddress, setBillingAddress] = useState('');
  const [cardName, setCardName] = useState('');
  // Live mode (Foresite server on for this device): step one creates a real account and organisation.
  const [liveMode, setLiveMode] = useState(false);
  const [busy, setBusy] = useState(false);
  const [registered, setRegistered] = useState(false);
  useEffect(() => { setLiveMode(!invited && liveAuthAvailable()); }, [invited]);
  const current = steps[step] ?? 'Welcome';
  const selected = PRICING_TIERS.find(t => t.id === plan) ?? PRICING_TIERS[1];
  useEffect(() => { if (!waiting) return; const timer = window.setTimeout(() => setWaiting(v => Math.max(0, v - 1)), 1000); return () => window.clearTimeout(timer); }, [waiting]);
  const update = (key: keyof typeof fields, value: string) => setFields(previous => ({ ...previous, [key]: value }));
  function generate() { setFields({ ...DEMO_FORM, company: organisation || DEMO_FORM.company, code: code || '', email: invitedEmail || DEMO_FORM.email }); setEmailCode(EMAIL_PREVIEW_CODE); setSmsCode(SMS_PREVIEW_CODE); setBillingAddress(DEMO_FORM.address); setCardName('Lochy Davies'); setError(null); }
  function finish(beta = false) {
    // Only non-sensitive presentation data is retained; passwords and card details never enter storage.
    window.sessionStorage.setItem(ONBOARDING_PREVIEW_KEY, JSON.stringify({ first: fields.first || 'Beta', last: fields.last || 'Tester', company: fields.company || 'Foresite Beta Workspace', email: fields.email || 'beta@example.test', plan, kind: beta ? 'subscriber' : kind }));
    window.sessionStorage.setItem(BETA_PREVIEW_KEY, beta ? 'administrator' : invited ? kind === 'client-invite' ? 'client' : 'trade' : 'owner');
    if (!beta && liveMode && readLiveSession()) { setFields(previous => ({ ...previous, password: '', confirm: '' })); void navigate({ to: '/app/welcome' }); return; }
    startDemoSession(fields.email || 'beta@example.test', false);
    setFields(previous => ({ ...previous, password: '', confirm: '' }));
    void navigate({ to: beta ? '/app' : invited ? kind === 'client-invite' ? '/app/client-portal' : '/app/trade-portal' : '/app/welcome' });
  }
  /** Register, sign in and create the organisation; a retry skips whatever already succeeded. */
  async function createLiveAccount() {
    const email = fields.email.trim();
    const signedIn = readLiveSession();
    if (!registered || signedIn?.me.email.toLowerCase() !== email.toLowerCase()) {
      if (!registered) {
        const phone = fields.mobile.trim();
        await liveRegister({ email, password: fields.password, first_name: fields.first.trim(), last_name: fields.last.trim(), ...(phone ? { phone } : {}) });
        setRegistered(true);
      }
      authService.logout();
      await liveSignIn(email, fields.password, false);
    }
    const session = readLiveSession();
    if (session && membershipsFromMe(session.me).length === 0) {
      try { await liveCreateOrganisation(fields.company.trim()); }
      catch (cause) { throw new Error(`Your account was created, but the organisation could not be set up: ${cause instanceof Error ? cause.message : 'please try again.'}`); }
    }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    let issue: string | null = null;
    if (step === 0) {
      issue = accountIssue(fields, kind);
      if (!issue && kind === 'independent-trade' && (!fields.abn || !fields.licence || !fields.whiteCard || !fields.category || !fields.regions || !fields.liability)) issue = 'Complete your ABN, licence, White Card, trade category, service regions and public liability details.';
    } else if (current === 'Verify Email') issue = verificationIssue(emailCode, EMAIL_PREVIEW_CODE);
    else if (current === 'Verify Mobile') issue = verificationIssue(smsCode, SMS_PREVIEW_CODE);
    else if (current === 'Payment Details' && (!payment || !cardName.trim() || !billingAddress.trim())) issue = 'Enter a billing name and address and acknowledge the payment preview.';
    else if (current === 'Organisation Setup' && (!fields.company.trim() || !fields.abn.trim() || !fields.address.trim() || !fields.contact.trim() || !fields.employees || Number(fields.employees) < 1)) issue = 'Complete your organisation details, including at least one employee.';
    setError(issue); if (issue) return;
    if (step === 0 && liveMode) {
      setBusy(true);
      try { await createLiveAccount(); }
      catch (cause) { setError(cause instanceof Error ? cause.message : 'The account could not be created. Please try again.'); return; }
      finally { setBusy(false); }
    }
    if (current === 'Welcome') { finish(); return; }
    if (step === 0) setFields(previous => ({ ...previous, password: '', confirm: '' }));
    setStep(v => v + 1); setWaiting(current === 'Create Account' || current === 'Create Password' || current === 'Verify Email' ? RESEND_SECONDS : 0);
  }
  function field(key: keyof typeof fields, label: string, type = 'text', optional = false) {
    return <div key={key} className="space-y-2"><Label htmlFor={`onboarding-${key}`}>{label}{optional ? ' (optional)' : ''}</Label><Input id={`onboarding-${key}`} type={type} value={fields[key]} onChange={e => update(key, e.target.value)} autoComplete={type === 'password' ? 'new-password' : key === 'email' ? 'email' : key === 'mobile' ? 'tel' : 'off'} /></div>;
  }
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3"><Button asChild variant="ghost" size="sm"><Link to="/login"><ArrowLeft /> Sign In</Link></Button><Button size="sm" variant="outline" onClick={generate}><WandSparkles /> Generate Demo Data</Button></div>
    <div className="mt-7"><p className="text-xs font-semibold uppercase text-azure">{invited ? 'Invitation preview' : 'Start your Foresite trial'}</p><h1 className="mt-3 text-3xl font-semibold">{invited ? kind === 'client-invite' ? 'Join your Client Portal' : 'Join your Trade Portal' : 'Your next project starts here.'}</h1><p className="mt-3 text-sm text-muted-foreground">{invited ? `${organisation || 'Your builder'} · No subscription or payment required.` : 'One account. Your organisation. Everyone connected.'}</p></div>
    <p className="mt-5 flex items-start gap-2 border-l-2 border-azure pl-4 text-xs leading-relaxed text-muted-foreground"><ShieldCheck className="size-4 shrink-0" />{liveMode ? 'The first step creates your Foresite account and organisation. The verification, plan and payment steps are a preview: no email or SMS is sent and no payment is collected.' : 'Beta preview · no account is created, no email or SMS is sent, and no payment is collected.'}</p>
    {!invited && <div className="mt-5 flex flex-wrap gap-3"><Button asChild size="sm" variant={kind === 'subscriber' ? 'default' : 'outline'}><Link to="/login/register" search={{ kind: 'subscriber' }}>Construction Business</Link></Button><Button asChild size="sm" variant={kind === 'independent-trade' ? 'default' : 'outline'}><Link to="/login/register" search={{ kind: 'independent-trade' }}>Independent Trade</Link></Button></div>}
    <ol className="mt-7 grid grid-cols-2 gap-3 border-y border-border py-5 sm:grid-cols-4 lg:grid-cols-7" aria-label="Onboarding progress">{steps.map((label, i) => <li key={label} aria-current={step === i ? 'step' : undefined} className="flex items-center gap-2"><span className={`grid size-7 shrink-0 place-items-center rounded-full text-xs ${i <= step ? 'bg-azure text-azure-foreground' : 'bg-muted text-muted-foreground'}`}>{i < step ? <Check className="size-3" /> : i + 1}</span><span className="text-xs font-medium">{label}</span></li>)}</ol>
    <form onSubmit={submit} noValidate className="py-8"><h2 className="text-2xl font-semibold">{current === 'Verify Email' ? 'Verify Your Email' : current === 'Verify Mobile' ? 'Verify Mobile Number' : current === 'Welcome' ? 'Welcome To Foresite' : current}</h2>
      {step === 0 && <div className="mt-6 max-w-3xl"><div className="grid gap-5 sm:grid-cols-2">{field('first', 'First Name')}{field('last', 'Last Name')}{!invited && field('company', 'Company Name')}{field('email', 'Email Address', 'email')}{!invited && field('mobile', 'Mobile Number', 'tel')}{field('password', 'Password', 'password')}{field('confirm', 'Confirm Password', 'password')}{field('code', invited ? 'Invitation / Organisation Code' : 'Referral / Organisation Code', 'text', !invited)}</div><p className="mt-4 text-xs text-muted-foreground">At least 12 characters, with uppercase, lowercase, a number and a special character.</p>{!invited && <p className="mt-2 text-xs text-muted-foreground">New subscribers need no code. Partner, referral and organisation codes are reserved for future validation.</p>}{invited && <p className="mt-2 text-xs text-muted-foreground">Invitation links are illustrative; codes do not verify membership or grant real access.</p>}
        {kind === 'independent-trade' && <><h3 className="mt-7 font-semibold">Trade &amp; Compliance Details</h3><div className="mt-4 grid gap-5 sm:grid-cols-2">{field('abn', 'ABN')}{field('licence', 'Licence Number')}{field('whiteCard', 'White Card')}{field('category', 'Trade Category')}{field('regions', 'Service Regions')}{field('liability', 'Public Liability')}</div><p className="mt-5 text-xs text-muted-foreground">Future compliance uploads</p><div className="mt-2 flex flex-wrap gap-2">{['Working At Heights', 'EWP', 'Insurance', 'Additional Certifications'].map(label => <Button key={label} disabled variant="outline" size="sm">{label}</Button>)}</div></>}
      </div>}
      {(current === 'Verify Email' || current === 'Verify Mobile') && <div className="mt-6 max-w-md space-y-5"><p className="text-sm text-muted-foreground">{current === 'Verify Email' ? fields.email : fields.mobile}</p><Label htmlFor="verification-code">6 Digit Verification Code</Label><Input id="verification-code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={current === 'Verify Email' ? emailCode : smsCode} onChange={e => { const value = e.target.value.replace(/\D/g, ''); if (current === 'Verify Email') setEmailCode(value); else setSmsCode(value); }} /><p className="text-sm text-azure">Preview code: {current === 'Verify Email' ? EMAIL_PREVIEW_CODE : SMS_PREVIEW_CODE}</p><Button type="button" variant="outline" disabled={waiting > 0} onClick={() => setWaiting(RESEND_SECONDS)}>{waiting ? `Resend Code in ${waiting}s` : 'Resend Code'}</Button><p className="text-xs text-muted-foreground">Demonstration only · no identity or mobile verification occurs.</p></div>}
      {current === 'Choose Plan' && <><div className="mt-6 grid gap-5 lg:grid-cols-3">{PRICING_TIERS.map(tier => <article key={tier.id} className={`flex flex-col rounded-lg border bg-card p-5 ${plan === tier.id ? 'border-azure ring-1 ring-azure' : 'border-border'}`}><div className="flex flex-wrap justify-between gap-2"><h3 className="text-lg font-semibold">{tier.name}</h3>{tier.featured && <span className="text-xs font-semibold text-azure">Most Popular</span>}</div><p className="mt-4 text-3xl font-semibold">{money(tier.price)}</p><p className="mt-1 text-sm text-muted-foreground">{tier.unit} · AUD, excluding GST</p>{tier.includedUsers && <p className="mt-2 text-xs text-muted-foreground">{tier.includedUsers} users included · extra users {money(tier.additionalUserPrice ?? 0)} / month</p>}<p className="mt-3 text-xs text-muted-foreground">{tier.audience}</p><ul className="my-5 flex-1 space-y-2 text-sm">{tier.features.map(feature => <li key={feature} className="flex gap-2"><Check className="size-4 shrink-0 text-azure" />{feature}</li>)}</ul><Button type="button" variant={plan === tier.id ? 'default' : 'outline'} aria-pressed={plan === tier.id} onClick={() => setPlan(tier.id)}>{plan === tier.id ? 'Selected' : `Select ${tier.name}`}</Button></article>)}</div><details className="mt-6"><summary className="cursor-pointer text-sm font-semibold text-azure">Compare Plan Features</summary><div className="mt-4"><PlanComparison firstColumn="Feature" /></div></details></>}
      {current === 'Payment Details' && <div className="mt-6 max-w-2xl space-y-5"><div className="border-l-2 border-azure pl-4"><h3 className="font-semibold">{TRIAL_DAYS} Day Free Trial</h3><p className="mt-2 text-sm text-muted-foreground">No platform restrictions during trial.</p><p className="mt-2 text-sm">{selected?.name}: {money(selected?.price ?? 100)} {selected?.unit} after trial.</p><p className="mt-2 text-xs text-muted-foreground">Intended live flow: billing commences automatically at trial expiry. No trial clock or billing is active in this preview.</p></div><div className="grid gap-5 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="card-name">Name On Card</Label><Input id="card-name" value={cardName} onChange={e => setCardName(e.target.value)} /></div><div className="space-y-2"><Label htmlFor="card-number">Card Number</Label><Input id="card-number" disabled value="4242 4242 4242 4242" /></div><div className="space-y-2"><Label htmlFor="card-expiry">Expiry Date</Label><Input id="card-expiry" disabled value="12 / 30" /></div><div className="space-y-2"><Label htmlFor="card-ccv">CCV</Label><Input id="card-ccv" disabled value="•••" /></div><div className="space-y-2 sm:col-span-2"><Label htmlFor="billing-address">Billing Address</Label><Input id="billing-address" value={billingAddress} onChange={e => setBillingAddress(e.target.value)} /></div></div><p className="flex items-start gap-2 text-xs text-muted-foreground"><CreditCard className="size-4 shrink-0" />Payment provider not connected. Do not enter real card information.</p><label className="flex items-start gap-3 text-sm"><Checkbox checked={payment} onCheckedChange={v => setPayment(v === true)} />I understand this is a payment preview and no charge will occur.</label><details><summary className="cursor-pointer text-sm font-medium">Future Trial Communications &amp; Usage Recommendation</summary><div className="mt-4 space-y-3 text-sm text-muted-foreground"><p>1 day remaining: email and SMS reminder.</p><p>Trial expired: email and SMS; trial finished, plan assigned, billing activated.</p><p>Suggested plan based on usage: 15 users · 52 projects · Professional recommended.</p><p>Future functionality only · no messages, monitoring or automatic allocation are active.</p></div></details></div>}
      {current === 'Organisation Setup' && <div className="mt-6 grid max-w-3xl gap-5 sm:grid-cols-2">{field('company', 'Organisation Name')}{field('abn', 'ABN')}{field('address', 'Business Address')}{field('contact', 'Primary Contact')}<div className="space-y-2"><Label htmlFor="industry">Industry Type</Label><Select value={fields.industry} onValueChange={v => update('industry', v)}><SelectTrigger id="industry"><SelectValue /></SelectTrigger><SelectContent>{INDUSTRIES.map(industry => <SelectItem key={industry} value={industry}>{industry}</SelectItem>)}</SelectContent></Select></div>{field('employees', 'Number Of Employees', 'number')}</div>}
      {current === 'Welcome' && <div className="mt-6 max-w-xl space-y-4"><p className="text-lg">{fields.first}, your {invited ? 'portal' : 'workspace'} preview is ready.</p><p className="text-sm text-muted-foreground">{fields.company || organisation} · {invited ? 'External user · included' : selected?.name}</p><p className="text-xs text-muted-foreground">Your identity has not been verified. No subscription or real permissions have been activated.</p></div>}
      {error && <p role="alert" className="mt-5 text-sm text-destructive">{error}</p>}
      <div className="mt-8 flex flex-wrap justify-between gap-3 border-t border-border pt-5"><Button type="button" variant="outline" disabled={step === 0} onClick={() => { setStep(v => Math.max(0, v - 1)); setError(null); }}>Back</Button><Button type="submit" disabled={busy} className="bg-azure text-azure-foreground hover:bg-azure/90">{busy ? 'Creating account…' : current === 'Welcome' ? invited ? 'Access Portal Preview' : 'Open My Workspace' : 'Continue'} <ArrowRight /></Button></div>
    </form>
    <div className="border-t border-border pt-4"><Button type="button" size="sm" variant="ghost" onClick={() => finish(true)}><FlaskConical /> Skip For Beta Testing</Button><p className="mt-2 text-xs text-muted-foreground">Owner Workspace · Administrator simulation only. No verification or payment bypass exists for real accounts.</p></div>
  </>;
}
