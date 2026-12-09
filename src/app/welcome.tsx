/** Welcome banner (Figma "Splash"): logo, company name and Get started. Shown when the app opens signed out. */
import { Welcome } from '@/components/Brand';

export default Welcome;

/** Show a message instead of closing the app if this screen fails to draw. */
export { ScreenError as ErrorBoundary } from '@/components/ScreenError';
