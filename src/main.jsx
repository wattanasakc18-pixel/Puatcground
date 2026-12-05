import React from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { AuthTransitionProvider } from './context/AuthTransitionContext.jsx';
import { ToastProvider } from './components/ui/Toast.jsx';
import './index.css';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // ลองใหม่สูงสุด 2 ครั้งสำหรับ error เน็ตสะดุด/สลับ Wi-Fi ↔ 4G แต่ไม่ลองซ้ำถ้าเป็น error สิทธิ์หรือ 4xx
      retry: (failureCount, error) => {
        if (failureCount >= 2) return false;
        const status = error?.status ?? error?.statusCode;
        if (status && status >= 400 && status < 500 && status !== 408 && status !== 429) {
          return false;
        }
        if (error?.code === '42501' || error?.code === 'PGRST116') return false;
        return true;
      },
      retryDelay: (attempt) => Math.min(1000 * (attempt + 1) + Math.floor(Math.random() * 400), 4000),
      staleTime: 15_000,
      gcTime: 15 * 60_000,
      refetchOnWindowFocus: true,
      refetchOnReconnect: true,
    },
  },
});

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <AuthTransitionProvider>
            <ToastProvider>
              <App />
            </ToastProvider>
          </AuthTransitionProvider>
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  </React.StrictMode>,
);
