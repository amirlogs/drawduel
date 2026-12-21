import { useCallback, useEffect, useState } from 'react';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { RoomPage } from './pages/RoomPage';

function AppRouter() {
  const { user, isLoading } = useAuth();
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);

  const navigate = useCallback((nextPath: string) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    setPathname(nextPath);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!isLoading && user && (pathname === '/login' || pathname === '/register')) {
      navigate('/');
    }
  }, [isLoading, user, pathname, navigate]);

  if (pathname === '/login') {
    return (
      <LoginPage
        onNavigateRegister={() => navigate('/register')}
        onSuccess={() => navigate('/')}
        onGuestJoinRoom={(code) => navigate(`/room/${code}`)}
      />
    );
  }

  if (pathname === '/register') {
    return (
      <RegisterPage onNavigateLogin={() => navigate('/login')} onSuccess={() => navigate('/')} />
    );
  }

  const roomMatch = /^\/room\/([A-Za-z0-9]+)$/.exec(pathname);
  if (roomMatch && roomMatch[1]) {
    const roomCode = roomMatch[1].toUpperCase();
    return (
      <ProtectedRoute onUnauthenticated={() => navigate('/login')}>
        <RoomPage roomCode={roomCode} onLeaveRoom={() => navigate('/')} />
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute onUnauthenticated={() => navigate('/login')}>
      <DashboardPage onEnterRoom={(code) => navigate(`/room/${code}`)} />
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <AuthProvider>
      <AppRouter />
    </AuthProvider>
  );
}

export default App;
