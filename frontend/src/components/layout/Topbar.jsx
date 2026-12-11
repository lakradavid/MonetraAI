import { Menu, Bell, ChevronDown, LogOut, User } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useNavigate } from 'react-router-dom';

export default function Topbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [dropOpen, setDropOpen] = useState(false);

  const now = new Date();
  const dateStr = now.toLocaleDateString('en-IN', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <header className="h-16 bg-navy-900 border-b border-navy-700 flex items-center justify-between px-4 lg:px-6 shrink-0">
      {/* Left */}
      <div className="flex items-center gap-4">
        <button
          onClick={onMenuClick}
          className="lg:hidden text-gray-400 hover:text-white p-1"
        >
          <Menu size={22} />
        </button>
        <div className="hidden sm:block">
          <p className="text-gray-400 text-sm">{dateStr}</p>
        </div>
      </div>

      {/* Right */}
      <div className="flex items-center gap-3">
        {/* Notification bell (placeholder) */}
        <button className="relative p-2 text-gray-400 hover:text-white hover:bg-navy-800 rounded-xl transition-colors">
          <Bell size={20} />
          <span className="absolute top-1.5 right-1.5 w-2 h-2 bg-emerald-400 rounded-full" />
        </button>

        {/* Profile dropdown */}
        <div className="relative">
          <button
            onClick={() => setDropOpen(!dropOpen)}
            className="flex items-center gap-2 px-3 py-2 hover:bg-navy-800 rounded-xl transition-colors"
          >
            <div className="w-8 h-8 bg-emerald-500 rounded-full flex items-center justify-center text-white font-semibold text-sm">
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <span className="hidden sm:block text-sm text-gray-200 font-medium">
              {user?.name?.split(' ')[0]}
            </span>
            <ChevronDown size={16} className="text-gray-400" />
          </button>

          {dropOpen && (
            <div className="absolute right-0 top-full mt-2 w-48 bg-navy-800 border border-navy-700 rounded-xl shadow-xl z-50">
              <button
                onClick={() => { setDropOpen(false); navigate('/settings'); }}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-300 hover:text-white hover:bg-navy-700 rounded-t-xl transition-colors"
              >
                <User size={16} /> Profile Settings
              </button>
              <button
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 text-sm text-red-400 hover:text-red-300 hover:bg-navy-700 rounded-b-xl transition-colors border-t border-navy-700"
              >
                <LogOut size={16} /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
