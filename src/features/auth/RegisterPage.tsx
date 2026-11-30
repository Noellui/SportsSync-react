import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { useNavigate, Link } from 'react-router-dom';
import { ArrowLeft, User, Mail, Phone, Lock } from 'lucide-react';
import { Logo } from '../../core/components/Logo';
import { PrimaryButton } from '../../core/components/PrimaryButton';
import { TextField } from '../../core/components/TextField';
import { registerSchema, type RegisterInput } from '../../core/utils/validators';
import { useRegister, useSports } from '../../data/store/hooks';

export function RegisterPage() {
  const navigate = useNavigate();
  const registerMutation = useRegister();
  const { data: sports = [], isFetching, isError, refetch } = useSports();
  const hasSports = sports.length > 0;
  let sportPlaceholder = 'Select a sport';
  if (!hasSports) {
    sportPlaceholder = isFetching ? 'Loading sports…' : 'No sports available';
    if (isError && !isFetching) sportPlaceholder = 'Could not load sports';
  }

  const {
    register: reg,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    defaultValues: { role: 'player', preferred_sport: '' },
  });

  const onSubmit = async (data: RegisterInput) => {
    try {
      await registerMutation.mutateAsync(data);
      toast.success('Account created! You can now sign in.');
      navigate('/login', { replace: true, state: { email: data.email } });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Registration failed');
    }
  };

  return (
    <div className="relative min-h-[100dvh] overflow-y-auto">
      <div className="fixed inset-0" aria-hidden>
        <img src="/images/login_hero.jpg" alt="" className="h-full w-full object-cover" />
        <div className="absolute inset-0 bg-gradient-to-b from-bg/95 via-bg/80 to-bg" />
      </div>

      <div className="relative z-10 mx-auto w-full max-w-[440px] px-5 pb-10 pt-6">
        <div className="flex items-center justify-between">
          <Link to="/login" className="flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-text min-h-11">
            <ArrowLeft size={16} aria-hidden /> Back
          </Link>
          <Logo size={36} withWordmark={false} />
        </div>

        <motion.div
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: 'easeOut' }}
          className="mt-8"
        >
          <h1 className="font-display text-[30px] font-bold text-text">Create account</h1>
          <p className="mt-1 text-[14px] text-muted">Join Manjalpur Sports as a player.</p>

          <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
            <TextField label="Full name" id="full_name" autoComplete="name" placeholder="Your name" icon={User} error={errors.full_name?.message} {...reg('full_name')} />
            <TextField label="Email" id="email" type="email" autoComplete="email" placeholder="you@example.com" icon={Mail} error={errors.email?.message} {...reg('email')} />
            <TextField label="Phone" id="phone_number" type="tel" autoComplete="tel" placeholder="+91 98765 43210" icon={Phone} error={errors.phone_number?.message} {...reg('phone_number')} />
            <TextField label="Password" id="password" type="password" autoComplete="new-password" placeholder="At least 8 characters" icon={Lock} showPasswordToggle error={errors.password?.message} {...reg('password')} />
            <TextField label="Confirm password" id="confirm_password" type="password" autoComplete="new-password" placeholder="Repeat password" icon={Lock} showPasswordToggle error={errors.confirm_password?.message} {...reg('confirm_password')} />

            <div>
              <label htmlFor="preferred_sport" className="mb-1.5 block text-[12.5px] font-medium text-muted">
                Preferred sport
              </label>
              <select
                id="preferred_sport"
                {...reg('preferred_sport')}
                required
                disabled={!hasSports}
                aria-invalid={!!errors.preferred_sport}
                aria-describedby={errors.preferred_sport ? 'preferred_sport-error' : undefined}
                className="h-12 w-full rounded-2xl border border-line bg-elevated px-4 text-[15px] text-text focus:outline-none focus:ring-[1.5px] focus:ring-primary disabled:text-muted aria-invalid:border-danger/60"
              >
                <option value="" disabled>{sportPlaceholder}</option>
                {sports.map((sport) => (
                  <option key={sport.sport_id} value={sport.sport_name}>{sport.sport_name}</option>
                ))}
              </select>
              {errors.preferred_sport && (
                <p id="preferred_sport-error" role="alert" className="mt-1.5 text-[12.5px] text-danger">
                  {errors.preferred_sport.message}
                </p>
              )}
              {!hasSports && !isFetching && (
                <button type="button" onClick={() => void refetch()} className="min-h-11 text-[13px] font-semibold text-primary">
                  Retry
                </button>
              )}
            </div>
            <TextField label="City" id="city" autoComplete="address-level2" placeholder="Vadodara" error={errors.city?.message} {...reg('city')} />

            <PrimaryButton type="submit" size="lg" full disabled={!hasSports} loading={registerMutation.isPending}>
              Create account
            </PrimaryButton>
          </form>

          <p className="mt-5 text-center text-[13.5px] text-muted">
            Already have an account?{' '}
            <Link to="/login" className="font-semibold text-primary">Sign in</Link>
          </p>
        </motion.div>
      </div>
    </div>
  );
}
