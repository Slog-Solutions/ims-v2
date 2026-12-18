import { useEffect } from 'react';
import { BrowserRouter } from 'react-router-dom';
import { Provider, useDispatch } from 'react-redux';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { store } from './store/index.js';
import { clearAuth, loadCurrentUser } from './store/slices/authSlice.js';
import { ThemeProvider } from './context/ThemeContext.jsx';
import { SocketProvider } from './context/SocketContext.jsx';
import AppRoutes from './routes/AppRoutes.jsx';
import { ToastProvider } from './components/layout/Toast.jsx';

import './App.css';

const queryClient = new QueryClient();

// Session loader component to fetch user info on mount
const SessionLoader = ({ children }) => {
  const dispatch = useDispatch();

  useEffect(() => {
    const handleAuthLogout = () => dispatch(clearAuth());
    window.addEventListener('auth:logout', handleAuthLogout);

    if (localStorage.getItem('accessToken')) {
      dispatch(loadCurrentUser());
    }

    return () => window.removeEventListener('auth:logout', handleAuthLogout);
  }, [dispatch]);

  return children;
};

function App() {
  return (
    <Provider store={store}>
      <QueryClientProvider client={queryClient}>
        <ThemeProvider>
          <SocketProvider>
            <ToastProvider>
              <BrowserRouter>
                <SessionLoader>
                  <AppRoutes />
                </SessionLoader>
              </BrowserRouter>
            </ToastProvider>
          </SocketProvider>
        </ThemeProvider>
      </QueryClientProvider>
    </Provider>
  );
}

export default App;
