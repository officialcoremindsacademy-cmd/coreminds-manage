import React, { useState } from 'react';
import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { auth } from '../firebase';
import { signOut } from 'firebase/auth';
import useAuth from '../hooks/useAuth';
import { 
  LayoutDashboard, 
  Users, 
  CalendarCheck, 
  CreditCard, 
  BarChart3, 
  LogOut,
  Menu,
  X,
  BookOpen,
  Layers
} from 'lucide-react';

const Layout = () => {
  const { userProfile } = useAuth();
  const navigate = useNavigate();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const handleLogout = async () => {
    try {
      await signOut(auth);
      navigate('/login');
    } catch (error) {
      console.error(error);
    }
  };

  const isAdmin = userProfile?.role === 'admin';

  const navLinks = [
    { name: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, show: true },
    { name: 'Students', path: '/students', icon: Users, show: true },
    { name: 'Sessions', path: '/sessions', icon: CalendarCheck, show: true },
    { name: 'Payments', path: '/payments', icon: CreditCard, show: isAdmin },
    { name: 'Reports', path: '/reports', icon: BarChart3, show: isAdmin },
    { name: 'Batches', path: '/batches', icon: Layers, show: isAdmin },
  ];

  const initials = userProfile?.name
    ? userProfile.name.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2)
    : 'U';

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      {/* Mobile Top Navbar */}
      <div className="md:hidden fixed top-0 w-full bg-indigo-800 border-b border-indigo-700 z-50 flex items-center justify-between px-4 h-14 shadow-md">
        <button
          onClick={() => setIsMobileMenuOpen(true)}
          className="text-indigo-200 hover:text-white transition-colors"
          aria-label="Open menu"
        >
          <Menu className="w-6 h-6" />
        </button>
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-300" />
          <span className="font-bold text-white text-sm">Coreminds</span>
        </div>
        <div className="w-8 h-8 rounded-full bg-indigo-600 border-2 border-indigo-400 flex items-center justify-center text-white text-xs font-bold">
          {initials}
        </div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-gray-900/70 z-40 md:hidden backdrop-blur-sm"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <div
        className={`fixed inset-y-0 left-0 transform ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        } md:relative md:translate-x-0 z-50 w-64 flex flex-col transition-transform duration-200 ease-in-out`}
        style={{ background: 'linear-gradient(180deg, #312e81 0%, #3730a3 100%)' }}
      >
        {/* Logo */}
        <div className="h-16 flex items-center justify-between px-5 border-b border-indigo-600/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 bg-white bg-opacity-20 rounded-lg flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-white text-sm leading-tight block">Coreminds</span>
              <span className="text-indigo-300 text-xs leading-tight block">Academy</span>
            </div>
          </div>
          <button
            className="md:hidden text-indigo-300 hover:text-white transition-colors"
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Role Badge */}
        <div className="px-5 py-3 border-b border-indigo-600/30">
          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
            isAdmin 
              ? 'bg-yellow-400 bg-opacity-20 text-yellow-300 border border-yellow-400/30'
              : 'bg-green-400 bg-opacity-20 text-green-300 border border-green-400/30'
          }`}>
            {isAdmin ? '⭐ Administrator' : '👨‍🏫 Teacher'}
          </span>
        </div>

        {/* Nav Links */}
        <nav className="flex-1 overflow-y-auto py-4 px-3 space-y-1">
          {navLinks.filter(link => link.show).map((link) => {
            const Icon = link.icon;
            return (
              <NavLink
                key={link.name}
                to={link.path}
                onClick={() => setIsMobileMenuOpen(false)}
                className={({ isActive }) =>
                  `flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-150 ${
                    isActive
                      ? 'bg-white bg-opacity-20 text-white shadow-sm'
                      : 'text-indigo-200 hover:bg-white hover:bg-opacity-10 hover:text-white'
                  }`
                }
              >
                <Icon className="w-5 h-5 mr-3 flex-shrink-0" />
                {link.name}
              </NavLink>
            );
          })}
        </nav>

        {/* User Footer */}
        <div className="p-4 border-t border-indigo-600/40">
          <div className="flex items-center mb-3 px-1">
            <div className="w-9 h-9 rounded-full bg-white bg-opacity-20 flex items-center justify-center text-white font-bold text-sm mr-3 flex-shrink-0 border border-white border-opacity-30">
              {initials}
            </div>
            <div className="overflow-hidden">
              <p className="text-sm font-semibold text-white truncate">{userProfile?.name || 'User'}</p>
              <p className="text-xs text-indigo-300 capitalize">{userProfile?.role || 'staff'}</p>
            </div>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center w-full px-3 py-2 text-sm font-medium text-indigo-300 hover:text-white hover:bg-white hover:bg-opacity-10 rounded-lg transition-all duration-150"
          >
            <LogOut className="w-4 h-4 mr-3" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col overflow-hidden w-full pt-14 md:pt-0">
        <main className="flex-1 overflow-y-auto p-4 md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default Layout;
