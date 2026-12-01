import React, { useState } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import ComplaintAnalysis from './pages/ComplaintAnalysis';
import ComplaintExplorer from './pages/ComplaintExplorer';
import RootCauseIntelligence from './pages/RootCauseIntelligence';
import GeographicalAnalytics from './pages/GeographicalAnalytics';
import AIRecommendations from './pages/AIRecommendations';
import DepartmentManagement from './pages/DepartmentManagement';
import InterventionTracking from './pages/InterventionTracking';

function getStoredUser() {
  try {
    const raw = localStorage.getItem('user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export default function App() {
  const [token, setToken] = useState(() => localStorage.getItem('token'));
  const [user, setUser] = useState(() => getStoredUser());

  const handleLoginSuccess = (newToken, newUser) => {
    setToken(newToken);
    setUser(newUser);
  };

  const handleLogout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    setToken(null);
    setUser(null);
  };

  if (!token) {
    return (
      <Routes>
        <Route path="/login" element={<Login onLoginSuccess={handleLoginSuccess} />} />
        <Route path="*" element={<Login onLoginSuccess={handleLoginSuccess} />} />
      </Routes>
    );
  }

  return (
    <Layout user={user} onLogout={handleLogout}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/analyze" element={<ComplaintAnalysis />} />
        <Route path="/complaints" element={<ComplaintExplorer />} />
        <Route path="/root-causes" element={<RootCauseIntelligence />} />
        <Route path="/geography" element={<GeographicalAnalytics />} />
        <Route path="/recommendations" element={<AIRecommendations />} />
        <Route path="/departments" element={<DepartmentManagement />} />
        <Route path="/interventions" element={<InterventionTracking />} />
        <Route path="/login" element={<Navigate to="/" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}
