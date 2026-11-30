import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { useCampaign } from '@/lib/hooks';
import { Button, Empty, Screen } from './ui';

/** Shows a prompt instead of the screen when no campaign is selected. */
export function NeedsCampaign({ children }: { children: ReactNode }) {
  const campaign = useCampaign();
  const router = useRouter();
  if (campaign) return <>{children}</>;
  return (
    <Screen>
      <Empty
        text="Start a campaign to use this."
        action={<Button label="Start a campaign" variant="primary" icon="plus" onPress={() => router.push('/campaigns')} />}
      />
    </Screen>
  );
}
