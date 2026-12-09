/**
 * First screen: decide where to go. Signed out -> the welcome banner; no venture yet -> venture choice; else Home.
 * While the saved session loads, the brand screen stays up so the launch goes navy splash -> brand -> app.
 */
import { Redirect } from 'expo-router';

import { BrandSplash } from '@/components/Brand';
import { useAuth } from '@/lib/auth';

export default function Index() {
  const { ready, user } = useAuth();
  if (!ready) return <BrandSplash />;
  if (!user) return <Redirect href="/welcome" />;
  if (!user.selected_venture_id) return <Redirect href="/venture" />;
  return <Redirect href="/home" />;
}

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
