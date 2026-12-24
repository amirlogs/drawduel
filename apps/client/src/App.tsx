import { useCallback, useEffect, useState } from 'react';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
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
    const isAuthenticatedAccount =
      user !== null && user.isGuest !== true && !user.email.endsWith('@guest.drawduel.local');
    if (
      !isLoading &&
      isAuthenticatedAccount &&
      (pathname === '/login' || pathname === '/register')
    ) {
      navigate('/');
    }
  }, [isLoading, user, pathname, navigate]);

  if (pathname === '/login' || pathname === '/register') {
    return <LoginPage onSuccess={() => navigate('/')} onBackHome={() => navigate('/')} />;
  }

  const roomMatch = /^\/room\/([A-Za-z0-9]+)$/.exec(pathname);
  if (roomMatch && roomMatch[1]) {
    const roomCode = roomMatch[1].toUpperCase();
    return (
      <ProtectedRoute
        allowGuest
        initialRoomCode={roomCode}
        onUnauthenticated={() => navigate('/login')}
        onGuestJoined={(code) => navigate(`/room/${code}`)}
      >
        <RoomPage roomCode={roomCode} onLeaveRoom={() => navigate('/')} />
      </ProtectedRoute>
    );
  }

  return (
    <ProtectedRoute
      allowGuest={false}
      onUnauthenticated={() => navigate('/login')}
      onGuestJoined={(code) => navigate(`/room/${code}`)}
    >
      <DashboardPage onEnterRoom={(code) => navigate(`/room/${code}`)} />
    </ProtectedRoute>
  );
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppRouter />
      </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
