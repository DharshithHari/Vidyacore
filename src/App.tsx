import React from 'react';
import { Analytics } from '@vercel/analytics/react';
import { AppProvider, useApp } from './context/AppContext';
import { AuthPage } from './components/AuthPage';
import { AdminDashboard } from './components/AdminDashboard';
import { TeacherDashboard } from './components/TeacherDashboard';
import { StudentDashboard } from './components/StudentDashboard';
import { ParentDashboard } from './components/ParentDashboard';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ToastContainer } from './components/ui';

const AppRouter: React.FC = () => {
  const { currentUser, toasts, dismissToast } = useApp();

  let screen: React.ReactNode;
  if (!currentUser) {
    screen = <AuthPage />;
  } else if (currentUser.role === 'admin') {
    screen = <AdminDashboard />;
  } else if (currentUser.role === 'teacher') {
    screen = <TeacherDashboard />;
  } else if (currentUser.role === 'student') {
    screen = <StudentDashboard />;
  } else {
    screen = <ParentDashboard />;
  }

  return (
    <>
      {screen}
      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppRouter />
        <Analytics />
      </AppProvider>
    </ErrorBoundary>
  );
}
