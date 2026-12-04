import { Redirect } from 'expo-router';

// Keep old links usable without retaining the garden concept in the interface.
export default function LegacyGardenRoute() {
  return <Redirect href="/sukur" />;
}
