import React, { useState } from 'react';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { Eye, EyeOff } from 'lucide-react';

export const AdminLoginPage: React.FC = () => {
  const { navigate, query } = useRouter();
  const { loginAsAdmin } = useAuth();

  const [identifier, setIdentifier] = useState('admin@snsrice.com');
  const [password, setPassword] = useState('admin123');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const redirectTarget = query.redirect ? decodeURIComponent(query.redirect) : '/admin';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const res = await loginAsAdmin(identifier, password);
      if (res.success) {
        setIsSuccess(true);
        setTimeout(() => {
          navigate(redirectTarget);
        }, 600);
      } else {
        setErrorMessage(res.error || 'Authentication failed. Please check your credentials.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred during login.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFillDemo = (email: string, pass: string) => {
    setIdentifier(email);
    setPassword(pass);
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col justify-between font-sans selection:bg-amber-500 selection:text-white relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-amber-600/15 blur-3xl pointer-events-none" />

      {/* Top Header */}
      <header className="p-4 sm:p-6 flex items-center justify-between max-w-6xl mx-auto w-full z-10">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500 flex items-center justify-center text-white font-semibold text-xs shadow-sm">
            SNS
          </div>
          <div>
            <span className="font-semibold text-sm text-white tracking-tight font-heading block">
              SNS FOODS
            </span>
            <span className="text-[10px] text-slate-400 font-semibold block">
              Wholesale &amp; Retail Operations
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-3 py-1.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:border-slate-700 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          
          <span>Return to Storefront</span>
        </button>
      </header>

      {/* Main Login Box */}
      <main className="flex-1 flex items-center justify-center p-4 z-10">
        <div className="w-full max-w-md bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8 shadow-sm backdrop-blur-md space-y-6">
          <div className="text-center space-y-1.5">
            
            <h1 className="text-2xl font-semibold text-white font-heading tracking-tight">
              Admin Login
            </h1>
            <p className="text-xs text-slate-400 max-w-xs mx-auto">
              Sign in to the back office.
            </p>
          </div>

          {/* Error Message */}
          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 bg-rose-950/60 border border-rose-800/80 rounded-2xl text-rose-200 text-xs flex items-start gap-2.5 animate-in fade-in duration-150"
            >
              
              <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
            </div>
          )}

          {/* Success Notification */}
          {isSuccess && (
            <div className="p-3.5 bg-emerald-950/60 border border-emerald-800/80 rounded-2xl text-emerald-200 text-xs flex items-center gap-2.5 animate-in fade-in duration-150">
              
              <div className="font-semibold">Authentication verified. Launching Admin OS...</div>
            </div>
          )}

          {/* Login Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="admin-identifier"
                className="block text-xs font-bold text-slate-300 mb-1.5"
              >
                Admin Email or Username
              </label>
              <div className="relative">
                
                <input
                  id="admin-identifier"
                  type="text"
                  autoComplete="username"
                  required
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                  placeholder="e.g. admin@snsrice.com"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 rounded-xl pl-10 pr-3.5 py-2.5 text-xs text-white placeholder-slate-500 font-medium transition-colors"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-bold text-slate-300"
                >
                  Password
                </label>
              </div>
              <div className="relative">
                
                <input
                  id="admin-password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter your password"
                  className="w-full bg-slate-950 border border-slate-800 focus:border-amber-500 focus:ring-1 focus:ring-amber-500 rounded-xl pl-10 pr-10 py-2.5 text-xs text-white placeholder-slate-500 font-medium transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors p-1 cursor-pointer"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || isSuccess}
              className="w-full py-3 px-4 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
            >
              {isLoading ? (
                <span>Authenticating...</span>
              ) : (
                <>
                  <span>Sign in</span>
                  
                </>
              )}
            </button>
          </form>

          {/* Quick Demo Credentials Assistant */}
          <div className="pt-4 border-t border-slate-800/80 space-y-2 text-xs">
            <span className="text-[11px] font-bold text-slate-400 block uppercase tracking-wider">
              Quick Demo Accounts (Offline / Local):
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleFillDemo('admin@snsrice.com', 'admin123')}
                className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 text-left transition-colors cursor-pointer"
              >
                <span className="font-bold text-white block text-[11px]">Praveen (Admin)</span>
                <span className="text-[10px] text-slate-400 block">admin@snsrice.com</span>
              </button>
              <button
                type="button"
                onClick={() => handleFillDemo('suresh@snsrice.com', 'owner123')}
                className="p-2 rounded-xl bg-slate-950 border border-slate-800 hover:border-amber-500/50 text-left transition-colors cursor-pointer"
              >
                <span className="font-bold text-white block text-[11px]">Suresh (Owner)</span>
                <span className="text-[10px] text-slate-400 block">suresh@snsrice.com</span>
              </button>
            </div>
          </div>

          {/* Switch to POS link */}
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => navigate('/pos/login')}
              className="text-[11px] text-amber-400 hover:text-amber-300 font-semibold underline underline-offset-2 transition-colors cursor-pointer"
            >
              Are you counter staff? Open Employee POS Login →
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="p-4 text-center text-xs text-slate-500 z-10">
        SNS Foods · Back office
      </footer>
    </div>
  );
};
