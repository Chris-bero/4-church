import { useState } from 'react';
import { AppDataProvider, useAppData } from './context/AppDataContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { AppShell } from './components/AppShell';
import { WeeklyCheckInView } from './components/WeeklyCheckInView';
import { ServantsMatrixView } from './components/ServantsMatrixView';
import { DirectoryView } from './components/DirectoryView';
import { ReportsView } from './components/ReportsView';
import { ServantProfileDrawer } from './components/ServantProfileDrawer';
import { FirebaseGuideModal } from './components/FirebaseGuideModal';
import { Toast } from './components/Toast';
import type { AppTab } from './types';

function MainApp() {
  const { user, authLoading, isDemoMode, toastMessage } = useAppData();
  const [activeTab, setActiveTab] = useState<AppTab>('weekly');
  const [guideOpen, setGuideOpen] = useState(false);
  const [selectedServantId, setSelectedServantId] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#f8fafc] flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="w-8 h-8 border-2 border-[#0f766e] border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-sm font-medium text-slate-600">جارٍ التحقق من الجلسة...</p>
        </div>
      </div>
    );
  }

  const isAuthorized = isDemoMode || user !== null;

  return (
    <>
      {!isAuthorized ? (
        <LoginView onOpenGuide={() => setGuideOpen(true)} />
      ) : (
        <AppShell
          activeTab={activeTab}
          onSelectTab={setActiveTab}
          onOpenGuide={() => setGuideOpen(true)}
        >
          {activeTab === 'weekly' && (
            <WeeklyCheckInView
              onGoToDirectory={() => setActiveTab('directory')}
              onOpenServantProfile={setSelectedServantId}
            />
          )}
          {activeTab === 'matrix' && (
            <ServantsMatrixView
              onGoToDirectory={() => setActiveTab('directory')}
              onOpenServantProfile={setSelectedServantId}
            />
          )}
          {activeTab === 'directory' && (
            <DirectoryView onOpenServantProfile={setSelectedServantId} />
          )}
          {activeTab === 'reports' && (
            <ReportsView onOpenServantProfile={setSelectedServantId} />
          )}
        </AppShell>
      )}

      {isAuthorized && (
        <ServantProfileDrawer
          servantId={selectedServantId}
          onClose={() => setSelectedServantId(null)}
        />
      )}

      <FirebaseGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />
      <Toast message={toastMessage} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppDataProvider>
        <MainApp />
      </AppDataProvider>
    </ErrorBoundary>
  );
}
