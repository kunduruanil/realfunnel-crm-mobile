/** First screen: decide where to go (login, venture choice or home). */
import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { Loading } from '@/components/ui';
import { useAuth } from '@/lib/auth';
import { colors } from '@/lib/theme';

export default function Index() {
  const { ready, user } = useAuth();
  if (!ready)
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, justifyContent: 'center' }}>
        <Loading text="Starting…" />
      </View>
    );
  if (!user) return <Redirect href="/login" />;
  if (!user.selected_venture_id) return <Redirect href="/venture" />;
  return <Redirect href="/home" />;
}
