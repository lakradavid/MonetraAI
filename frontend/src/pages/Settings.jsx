import { useState } from 'react';
import { Save, Eye, EyeOff, User, Lock, AlertCircle, CheckCircle } from 'lucide-react';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';

export default function Settings() {
  const { user, updateUser } = useAuth();
  const [profileForm, setProfileForm] = useState({
    name: user?.name || '', currency: user?.currency || 'INR', timezone: user?.timezone || 'Asia/Kolkata',
  });
  const [passForm, setPassForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [showPass, setShowPass] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [savingPass, setSavingPass] = useState(false);

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileMsg('');
    try {
      const res = await api.put('/auth/profile', profileForm);
      updateUser(res.data.user);
      setProfileMsg('success:Profile updated successfully!');
    } catch (err) {
      setProfileMsg(`error:${err.response?.data?.message || 'Update failed'}`);
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    setPassMsg('');
    if (passForm.newPassword !== passForm.confirm) {
      return setPassMsg('error:Passwords do not match');
    }
    if (passForm.newPassword.length < 6) {
      return setPassMsg('error:Password must be at least 6 characters');
    }
    setSavingPass(true);
    try {
      await api.put('/auth/change-password', {
        currentPassword: passForm.currentPassword,
        newPassword: passForm.newPassword,
      });
      setPassMsg('success:Password changed successfully!');
      setPassForm({ currentPassword: '', newPassword: '', confirm: '' });
    } catch (err) {
      setPassMsg(`error:${err.response?.data?.message || 'Failed to change password'}`);
    } finally {
      setSavingPass(false);
    }
  };

  const msgBox = (msg) => {
    if (!msg) return null;
    const [type, text] = msg.split(':');
    return (
      <div className={`flex items-center gap-2 text-sm px-3 py-2 rounded-xl mb-4
        ${type === 'success'
          ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400'
          : 'bg-red-500/10 border border-red-500/20 text-red-400'}`}>
        {type === 'success' ? <CheckCircle size={15} /> : <AlertCircle size={15} />}
        {text}
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-white font-bold text-2xl">Settings</h1>
        <p className="text-gray-400 text-sm mt-0.5">Manage your profile and account security.</p>
      </div>

      {/* Profile */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-emerald-500/20 rounded-xl flex items-center justify-center">
            <User size={18} className="text-emerald-400" />
          </div>
          <h2 className="text-white font-semibold">Profile Information</h2>
        </div>

        {msgBox(profileMsg)}

        <form onSubmit={saveProfile} className="space-y-4">
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Full Name</label>
            <input className="input" value={profileForm.name}
              onChange={(e) => setProfileForm({ ...profileForm, name: e.target.value })} required />
          </div>
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Email</label>
            <input className="input opacity-60" value={user?.email} disabled />
            <p className="text-gray-600 text-xs mt-1">Email cannot be changed.</p>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="text-gray-300 text-sm font-medium block mb-1.5">Currency</label>
              <select className="input" value={profileForm.currency}
                onChange={(e) => setProfileForm({ ...profileForm, currency: e.target.value })}>
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
            <div>
              <label className="text-gray-300 text-sm font-medium block mb-1.5">Timezone</label>
              <select className="input" value={profileForm.timezone}
                onChange={(e) => setProfileForm({ ...profileForm, timezone: e.target.value })}>
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York</option>
              </select>
            </div>
          </div>
          <button type="submit" disabled={savingProfile} className="btn-primary flex items-center gap-2">
            <Save size={16} /> {savingProfile ? 'Saving...' : 'Save Profile'}
          </button>
        </form>
      </div>

      {/* Password */}
      <div className="card">
        <div className="flex items-center gap-3 mb-6">
          <div className="w-10 h-10 bg-blue-500/20 rounded-xl flex items-center justify-center">
            <Lock size={18} className="text-blue-400" />
          </div>
          <h2 className="text-white font-semibold">Change Password</h2>
        </div>

        {msgBox(passMsg)}

        <form onSubmit={savePassword} className="space-y-4">
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Current Password</label>
            <input type="password" className="input" value={passForm.currentPassword}
              onChange={(e) => setPassForm({ ...passForm, currentPassword: e.target.value })} required />
          </div>
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">New Password</label>
            <div className="relative">
              <input type={showPass ? 'text' : 'password'} className="input pr-11"
                value={passForm.newPassword}
                onChange={(e) => setPassForm({ ...passForm, newPassword: e.target.value })} required />
              <button type="button" onClick={() => setShowPass(!showPass)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white">
                {showPass ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>
          <div>
            <label className="text-gray-300 text-sm font-medium block mb-1.5">Confirm New Password</label>
            <input type="password" className="input" value={passForm.confirm}
              onChange={(e) => setPassForm({ ...passForm, confirm: e.target.value })} required />
          </div>
          <button type="submit" disabled={savingPass} className="btn-primary flex items-center gap-2">
            <Lock size={16} /> {savingPass ? 'Updating...' : 'Update Password'}
          </button>
        </form>
      </div>

      {/* Account info */}
      <div className="card-sm border border-navy-700">
        <p className="text-gray-400 text-sm">
          Account created: <span className="text-white">{user?.createdAt ? new Date(user.createdAt).toLocaleDateString('en-IN') : 'N/A'}</span>
        </p>
        <p className="text-gray-500 text-xs mt-2">
          Your data is stored securely and never shared. Transactions are isolated per user account.
        </p>
      </div>
    </div>
  );
}
