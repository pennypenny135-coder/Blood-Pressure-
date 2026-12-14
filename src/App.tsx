import { RouterProvider } from 'react-router-dom';
import { HeartPulseIcon } from './components/icons';
import OnboardingFlow from './onboarding/OnboardingFlow';
import { useProfiles } from './hooks/useProfiles';
import { router } from './router';

export default function App() {
  const { loading, profiles } = useProfiles();

  if (loading) {
    return (
      <div className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-teal-50 text-teal-800">
        <HeartPulseIcon width={56} height={56} />
        <p className="text-lg font-semibold">載入緊…</p>
      </div>
    );
  }

  if (profiles.length === 0) return <OnboardingFlow />;

  return <RouterProvider router={router} />;
}
