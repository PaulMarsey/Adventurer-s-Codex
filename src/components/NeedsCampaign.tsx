import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useCampaign } from '@/lib/hooks';
import { Button, Empty, Screen } from './ui';

/** Shows a prompt instead of the screen when no realm is selected. */
export function NeedsCampaign({ children }: { children: ReactNode }) {
  const campaign = useCampaign();
  const router = useRouter();
  if (campaign) return <>{children}</>;
  return (
    <Screen>
      <Empty
        text="Start a realm you run, or one you visit as a player in someone else’s game."
        action={<Button label="Go to your realms" variant="primary" icon="orbit" onPress={() => router.push('/campaigns')} />}
      />
    </Screen>
  );
}
