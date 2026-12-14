import React from 'react';
import { ScheduleBuilderTab } from './components/builder/ScheduleBuilderTab';
import { ClassOffersTab } from './components/classes/ClassOffersTab';
import { FlowchartTab } from './components/flowchart/FlowchartTab';
import { Header } from './components/layout/Header';
import { ToastContainer } from './components/layout/ToastContainer';
import { SimulatorTab } from './components/simulator/SimulatorTab';
import { AppStateProvider, useAppState } from './context/AppStateContext';

const MainShell: React.FC = () => {
  const { activeTab } = useAppState();

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors">
      <Header />

      <main className="max-w-[1680px] mx-auto px-3 sm:px-6 py-5">
        {activeTab === 'flowchart' && <FlowchartTab />}
        {activeTab === 'classes' && <ClassOffersTab />}
        {activeTab === 'simulator' && <SimulatorTab />}
        {activeTab === 'builder' && <ScheduleBuilderTab />}
      </main>

      <ToastContainer />
    </div>
  );
};

export function App() {
  return (
    <AppStateProvider>
      <MainShell />
    </AppStateProvider>
  );
}

export default App;
