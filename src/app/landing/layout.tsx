import React, { Suspense } from 'react';
import LazyLoginModal from '@/components/shared/LazyLoginModal';
import TrackingScripts from '@/components/shared/TrackingScripts';
import { getAppSetting } from '@/lib/get-app-setting';
import QueryHydrator from '@/providers/QueryHydrator';

export default async function StandaloneLandingLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const settings = await getAppSetting();

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      <Suspense fallback={null}>
        <TrackingScripts tracking={settings?.tracking} />
      </Suspense>
      <QueryHydrator entries={[{ endpointName: 'getAppSetting', value: settings }]} />
      {children}
      <LazyLoginModal />
    </div>
  );
}
