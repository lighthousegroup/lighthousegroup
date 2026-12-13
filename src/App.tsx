import { Component, useEffect, type ReactNode } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './pages/HomePage';
import { PropertiesPage } from './pages/PropertiesPage';
import { PropertyDetailPage } from './pages/PropertyDetailPage';
import { SellPropertyPage } from './pages/SellPropertyPage';
import { AboutPage } from './pages/AboutPage';
import { ContactPage } from './pages/ContactPage';
import { LoginPage } from './pages/LoginPage';
import { AccountPage } from './pages/AccountPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AgentWorkspacePage } from './pages/AgentWorkspacePage';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

class ErrorBoundary extends Component<
  { children: ReactNode },
  { hasError: boolean; errorMessage: string }
> {
  state = { hasError: false, errorMessage: '' };
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, errorMessage: error?.message || '' };
  }
  render() {
    if (this.state.hasError) {
      let friendlyNote = 'Please reload the page or return to the homepage.';
      try {
        const parsed = JSON.parse(this.state.errorMessage);
        if (parsed?.error && parsed?.operationType) {
          friendlyNote = `Database permission or connectivity error (${parsed.operationType}): ${parsed.error}`;
        }
      } catch {
        // Keep default message
      }
      return (
        <div className="min-h-screen bg-[#F7F5F2] flex items-center justify-center p-6 text-center">
          <div className="max-w-md bg-white border border-[#E5E0D8] rounded-xl p-8 space-y-3">
            <h1 className="font-display text-2xl font-medium text-[#18181B]">
              Something went wrong
            </h1>
            <p className="text-sm text-[#52525B]">{friendlyNote}</p>
            <button
              type="button"
              onClick={() => window.location.assign('/')}
              className="px-5 py-2.5 text-xs font-medium bg-[#1E2923] text-white rounded-lg"
            >
              Return Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function AppShell() {
  const { pathname } = useLocation();
  const isInternalDesk = pathname.startsWith('/admin') || pathname.startsWith('/agent');

  return (
    <div className="min-h-screen flex flex-col">
      <ScrollToTop />
      {!isInternalDesk && <Navbar />}
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/properties" element={<PropertiesPage />} />
          <Route path="/properties/:id" element={<PropertyDetailPage />} />
          <Route path="/sell" element={<SellPropertyPage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/account" element={<AccountPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="/agent" element={<AgentWorkspacePage />} />
          <Route path="*" element={<HomePage />} />
        </Routes>
      </div>
      {!isInternalDesk && <Footer />}
    </div>
  );
}

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AuthProvider>
          <BrowserRouter>
            <AppShell />
          </BrowserRouter>
        </AuthProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
