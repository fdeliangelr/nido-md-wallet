"use client";

import React from 'react';
import { Dashboard } from '../../components/Dashboard';
import { isStandaloneDisplay } from '../../lib/pwa';

interface DashboardClientProps {
  currentUserId?: string;
  currentUserName?: string;
  partnerName?: string | null;
  coupleName?: string | null;
}

export const DashboardClient: React.FC<DashboardClientProps> = ({
  currentUserId,
  currentUserName,
  partnerName,
  coupleName,
}) => {
  const handleLogout = async () => {
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch (error) {
      console.error('Error al cerrar sesión:', error);
    }

    window.location.href = isStandaloneDisplay() ? '/auth' : '/';
  };

  return (
    <Dashboard
      onLogout={handleLogout}
      currentUserId={currentUserId}
      currentUserName={currentUserName}
      partnerName={partnerName}
      coupleName={coupleName}
    />
  );
};
