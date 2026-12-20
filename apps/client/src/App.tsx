import { useCallback, useEffect, useState } from 'react';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DashboardPage } from './pages/DashboardPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';

type RoutePath = '/' | '/login' | '/register';

function normalizePath(pathname: string): RoutePath {
  if (pathname === '/login' || pathname === '/register') {
    return pathname;
  }
  return '/';
}

function AppRouter() {
  const { user, isLoading } = useAuth();
  const [path, setPath] = useState<RoutePath>(() => normalizePath(window.location.pathname));

  const navigate = useCallback((nextPath: RoutePath) => {
    if (window.location.pathname !== nextPath) {
      window.history.pushState(null, '', nextPath);
    }
    setPath(nextPath);
  }, []);

  useEffect(() => {
    const handlePopState = () => {
      setPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    if (!isLoading && user && (path === '/login' || path === '/register')) {
      navigate('/');
    }
  }, [isLoading, user, path, navigate]);

  if (path === '/login') {
    return (
      <LoginPage onNavigateRegister={() => navigate('/register')} onSuccess={() => navigate('/')} />
    );
  }

  if (path === '/register') {
    return (
      <RegisterPage onNavigateLogin={() => navigate('/login')} onSuccess={() => navigate('/')} />
    );
  }

  return (
    <ProtectedRoute onUnauthenticated={() => navigate('/login')}>
      <DashboardPage />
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
