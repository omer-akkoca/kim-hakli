import { Stack } from 'expo-router';
import { AppStatusBar } from '@/src/components';

const AppNavigation = () => {
  return (
    <>
      <AppStatusBar />
      <Stack initialRouteName="index" screenOptions={{ headerShown: false }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="auth/login" />
        <Stack.Screen name="auth/withEmail" />
        <Stack.Screen name="invite/[ref]" />
        <Stack.Screen name="referral_source" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="story/[id]" />
        <Stack.Screen name="story/read/[id]" />
        <Stack.Screen name="story/vote/[id]" />
        <Stack.Screen name="story/voteResult/[id]" />
        <Stack.Screen name="search" />
        <Stack.Screen name="bookmarks" />
        <Stack.Screen name="vote_history" />
        <Stack.Screen name="unlocked_stories" />
        <Stack.Screen name="about" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="edit_profile" />
        <Stack.Screen name="complete_profile" />
        <Stack.Screen
          name="daily_vote"
          options={{
            presentation: 'formSheet',
            sheetGrabberVisible: true,
            sheetAllowedDetents: [0.5],
            sheetElevation: 8,
            sheetCornerRadius: 24,
            contentStyle: { backgroundColor: 'rgba(5,8,22,0.96)' },
          }}
        />
      </Stack>
    </>
  );
};

export { AppNavigation };
