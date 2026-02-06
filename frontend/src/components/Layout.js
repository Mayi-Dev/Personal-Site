import React from 'react';
import Sidebar from './Sidebar';

const Layout = ({ children }) => {
  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64" data-testid="main-content">
        {children}
      </main>
    </div>
  );
};

export default Layout;