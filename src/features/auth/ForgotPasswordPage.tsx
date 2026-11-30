import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useLocation } from 'react-router-dom';
import { ArrowLeft, Lock, Mail } from 'lucide-react';
import { Logo } from '../../core/components/Logo';
import { PrimaryButton } from '../../core/components/PrimaryButton';
import { TextField } from '../../core/components/TextField';
import { forgotPasswordSchema, type ForgotPasswordInput } from '../../core/utils/validators';
import { authRepository } from '../../data/repositories/authRepository';

type ResetStep = 'email' | 'otp' | 'password' | 'success';
const DEMO_CODE = '123456';

export function ForgotPasswordPage() {
  const location = useLocation();
  const [step, setStep] = useState<ResetStep>('email');
  const [code, setCode] = useState('');
  const [codeError, setCodeError] = useState('');
  const [saving, setSaving] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const { register, handleSubmit, trigger, getValues, formState: { errors } } = useForm<ForgotPasswordInput>({
    resolver: zodResolver(forgotPasswordSchema),
    mode: 'onBlur',
    defaultValues: { email: (location.state as { email?: string } | null)?.email ?? '' },
  });

  const continueWithEmail = async () => {
    if (await trigger('email')) setStep('otp');
  };

  const verifyCode = () => {
    if (code !== DEMO_CODE) {
      setCodeError('Incorrect code. Use the demo code shown below.');
      return;
    }
    setCodeError('');
    setStep('password');
  };

  const onSubmit = async ({ email, password }: ForgotPasswordInput) => {
    setResetError(null);
    setSaving(true);
    try {
      await authRepository.resetPassword(email, password);
      setStep('success');
    } catch (error) {
      setResetError(error instanceof Error ? error.message : 'Could not reset password');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="relative flex min-h-[100dvh] items-center overflow-hidden px-5 py-8">
      <div className="fixed inset-0" aria-hidden>
        <img src="/images/login_hero.jpg" alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-bg/95 via-bg/80 to-bg" />
      </div>
      <main className="relative z-10 mx-auto w-full max-w-[440px]">
        <div className="mb-8 flex items-center justify-between">
          <Link to="/login" className="flex min-h-11 items-center gap-2 text-[13px] font-semibold text-muted hover:text-text">
            <ArrowLeft size={16} aria-hidden /> Back to login
          </Link>
          <Logo size={36} withWordmark={false} />
        </div>
        <div className="rounded-[28px] border border-line bg-surface/85 p-6 backdrop-blur-[14px]">
          <h1 className="font-display text-[28px] font-bold text-text">Reset password</h1>
          {step === 'email' && (
            <form onSubmit={(event) => { event.preventDefault(); void continueWithEmail(); }} className="mt-6 space-y-4" noValidate>
              <p className="text-[13.5px] leading-6 text-muted">Enter your account email to start password recovery.</p>
              <TextField label="Email" id="reset-email" type="email" autoComplete="email" placeholder="you@example.com" icon={Mail} error={errors.email?.message} {...register('email')} />
              <PrimaryButton type="submit" size="lg" full>Continue</PrimaryButton>
            </form>
          )}
          {step === 'otp' && (
            <form onSubmit={(event) => { event.preventDefault(); verifyCode(); }} className="mt-6 space-y-4" noValidate>
              <p className="text-[13.5px] leading-6 text-muted">Enter the six-digit verification code for <span className="font-semibold text-text">{getValues('email')}</span>.</p>
              <div className="rounded-2xl border border-primary/30 bg-primary/10 px-4 py-3 text-[13px] text-text">
                Demo code: <strong className="tracking-[0.2em]">{DEMO_CODE}</strong>. No email is sent yet.
              </div>
              <TextField label="Demo verification code" id="reset-code" type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="6-digit code" value={code} onChange={(event) => { setCode(event.target.value.replace(/\D/g, '')); setCodeError(''); }} error={codeError} />
              <PrimaryButton type="submit" size="lg" full>Verify code</PrimaryButton>
              <button type="button" onClick={() => { setStep('email'); setCode(''); setCodeError(''); }} className="mx-auto block min-h-9 px-4 text-[13px] font-semibold text-primary">Change email</button>
            </form>
          )}
          {step === 'password' && (
            <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
              <p className="text-[13.5px] leading-6 text-muted">Code verified. Choose a new password for <span className="font-semibold text-text">{getValues('email')}</span>.</p>
              {resetError && <p role="alert" className="rounded-2xl border border-danger/40 bg-danger/10 p-3 text-[13px] text-danger">{resetError}</p>}
              <TextField label="New password" id="new-password" type="password" autoComplete="new-password" placeholder="At least 8 characters" icon={Lock} showPasswordToggle error={errors.password?.message} {...register('password')} />
              <TextField label="Confirm new password" id="confirm-new-password" type="password" autoComplete="new-password" placeholder="Repeat new password" icon={Lock} showPasswordToggle error={errors.confirm_password?.message} {...register('confirm_password')} />
              <PrimaryButton type="submit" size="lg" full loading={saving}>Update password</PrimaryButton>
            </form>
          )}
          {step === 'success' && (
            <div className="mt-7 space-y-4">
              <p role="status" className="rounded-2xl border border-success/40 bg-success/10 p-4 text-[14px] text-text">Password updated. Sign in with your new password.</p>
              <Link to="/login" state={{ email: getValues('email') }} className="mx-auto flex min-h-12 w-fit min-w-[180px] max-w-full items-center justify-center rounded-2xl bg-primary-gradient px-5 text-[14px] font-bold text-on-primary">Return to login</Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
