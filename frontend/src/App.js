import React, { useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { Toaster } from './components/ui/sonner';
import '@/App.css';
import { isAuthenticated } from './utils/auth';

import Login from './pages/Login';
import Overview from './pages/Overview';
import Leaderboard from './pages/Leaderboard';
import AmbassadorProfiles from './pages/AmbassadorProfiles';
import WeeklyComparison from './pages/WeeklyComparison';
import HistoricalComparison from './pages/HistoricalComparison';
import DataInput from './pages/DataInput';
import Settings from './pages/Settings';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';

function App() {
  useEffect(() => {
    document.body.classList.add('dark');
  }, []);

  return (
    <div className="App dark">
      <BrowserRouter>
        <Routes>
          <Route path="/login" element={<Login />} />
          
          <Route
            path="/dashboard"
            element={
              <ProtectedRoute>
                <Layout>
                  <Overview />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/leaderboard"
            element={
              <ProtectedRoute>
                <Layout>
                  <Leaderboard />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/ambassadors"
            element={
              <ProtectedRoute>
                <Layout>
                  <AmbassadorProfiles />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/comparison"
            element={
              <ProtectedRoute>
                <Layout>
                  <WeeklyComparison />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/historical"
            element={
              <ProtectedRoute>
                <Layout>
                  <HistoricalComparison />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/data-input"
            element={
              <ProtectedRoute>
                <Layout>
                  <DataInput />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <Layout>
                  <Settings />
                </Layout>
              </ProtectedRoute>
            }
          />
          
          <Route
            path="/"
            element={
              isAuthenticated() ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />
        </Routes>
      </BrowserRouter>
      <Toaster />
    </div>
  );
}

export default App;
