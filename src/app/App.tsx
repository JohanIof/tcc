import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { LoginScreen } from './components/LoginScreen';
import { MainLayout } from './components/MainLayout';
import { authService } from './services/authService';
import { SessionUser } from './types';

export default function App() {
  const [user, setUser] = useState<SessionUser | null | undefined>(undefined);

  useEffect(() => authService.subscribe(setUser), []);

  if (user === undefined) {
    return (
      <div className="min-h-screen grid place-items-center bg-[#f5f8f6] text-[#2d5a4a]">
        <div className="flex items-center gap-3 font-medium"><span className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent" /> Preparando o aplicativo...</div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <LoginScreen />} />
        <Route path="/dashboard" element={user ? <MainLayout user={user} page="dashboard" /> : <Navigate to="/login" replace />} />
        <Route path="/sectors" element={user ? <MainLayout user={user} page="sectors" /> : <Navigate to="/login" replace />} />
        <Route path="/events" element={user ? <MainLayout user={user} page="events" /> : <Navigate to="/login" replace />} />
        <Route path="*" element={<Navigate to={user ? '/dashboard' : '/login'} replace />} />
      </Routes>
      <Toaster position="top-center" richColors closeButton />
    </BrowserRouter>
  );
}
