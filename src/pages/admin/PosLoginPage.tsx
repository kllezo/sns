import React, { useState } from 'react';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { Eye, EyeOff, Store } from 'lucide-react';

export const PosLoginPage: React.FC = () => {
  const { navigate } = useRouter();
  const { loginAsEmployee } = useAuth();

  const [employeeId, setEmployeeId] = useState('pos.ramesh@snsrice.com');
  const [pin, setPin] = useState('1234');
  const [showPin, setShowPin] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);
    setIsLoading(true);

    try {
      const res = await loginAsEmployee(employeeId, pin);
      if (res.success) {
        setIsSuccess(true);
        setTimeout(() => {
          navigate('/admin/pos');
        }, 500);
      } else {
        setErrorMessage(res.error || 'Invalid counter credentials. Please try again.');
      }
    } catch (err: any) {
      setErrorMessage(err.message || 'An unexpected error occurred during POS login.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleFillDemo = (id: string, code: string) => {
    setEmployeeId(id);
    setPin(code);
    setErrorMessage(null);
  };

  return (
    <div className="min-h-screen bg-slate-900 text-slate-100 flex flex-col justify-between font-sans selection:bg-amber-500 selection:text-white relative">
      {/* Top Banner */}
      <header className="p-4 sm:p-6 flex items-center justify-between max-w-5xl mx-auto w-full z-10">
        <div className="flex items-center gap-2.5">
          
          <div>
            <span className="font-semibold text-sm text-white tracking-tight font-heading block">
              SNS POS COUNTER
            </span>
            <span className="text-[10px] text-amber-400 font-bold block">
              Sales Desk &amp; Billing Terminal
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => navigate('/')}
          className="px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700 text-slate-300 hover:text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          
          <span>Storefront</span>
        </button>
      </header>

      {/* Main Counter Login Container */}
      <main className="flex-1 flex items-center justify-center p-4 z-10">
        <div className="w-full max-w-lg bg-slate-950/80 border border-slate-800 rounded-2xl p-6 sm:p-10 shadow-sm backdrop-blur-sm space-y-6">
          <div className="text-center space-y-2">
            
            <h1 className="text-2xl sm:text-3xl font-semibold text-white font-heading tracking-tight">
              Counter login
            </h1>
            <p className="text-xs sm:text-sm text-slate-400 max-w-sm mx-auto">
              Sign in to start billing.
            </p>
          </div>

          {/* Error Alert */}
          {errorMessage && (
            <div
              role="alert"
              className="p-3.5 bg-rose-950/70 border border-rose-800 rounded-2xl text-rose-200 text-xs flex items-start gap-2.5 animate-in fade-in duration-150"
            >
              
              <div className="flex-1 font-medium leading-relaxed">{errorMessage}</div>
            </div>
          )}

          {/* Success Alert */}
          {isSuccess && (
            <div className="p-3.5 bg-emerald-950/70 border border-emerald-800 rounded-2xl text-emerald-200 text-xs flex items-center gap-2.5 animate-in fade-in duration-150">
              
              <div className="font-semibold">Counter shift verified! Opening POS Terminal...</div>
            </div>
          )}

          {/* High-Contrast Large Touch Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="pos-employee-id"
                className="block text-xs sm:text-sm font-bold text-slate-200 mb-1.5"
              >
                Employee ID or Username
              </label>
              <div className="relative">
                
                <input
                  id="pos-employee-id"
                  type="text"
                  autoComplete="username"
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  placeholder="e.g. pos.ramesh@snsrice.com or EMP-POS-003"
                  className="w-full bg-slate-900 border border-slate-700 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-2xl pl-12 pr-4 py-3.5 text-sm sm:text-base text-white placeholder-slate-500 font-semibold transition-all touch-target"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="pos-pin"
                className="block text-xs sm:text-sm font-bold text-slate-200 mb-1.5"
              >
                Counter PIN or Password
              </label>
              <div className="relative">
                
                <input
                  id="pos-pin"
                  type={showPin ? 'text' : 'password'}
                  autoComplete="current-password"
                  required
                  value={pin}
                  onChange={(e) => setPin(e.target.value)}
                  placeholder="Enter 4-digit PIN or password"
                  className="w-full bg-slate-900 border border-slate-700 focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 rounded-2xl pl-12 pr-12 py-3.5 text-sm sm:text-base text-white placeholder-slate-500 font-semibold tracking-wider transition-all touch-target"
                />
                <button
                  type="button"
                  onClick={() => setShowPin(!showPin)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white transition-colors p-2 cursor-pointer touch-target"
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                >
                  {showPin ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={isLoading || isSuccess}
              className="w-full py-4 px-6 rounded-2xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-sm sm:text-base shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50 touch-target"
            >
              {isLoading ? (
                <span>Verifying Counter Access...</span>
              ) : (
                <>
                  <span>Sign In &amp; Open POS Terminal</span>
                  
                </>
              )}
            </button>
          </form>

          {/* Quick Staff Preset */}
          <div className="pt-3 border-t border-slate-800 text-xs">
            <span className="text-[11px] font-bold text-slate-400 block uppercase tracking-wider mb-2">
              Staff Demo Account:
            </span>
            <button
              type="button"
              onClick={() => handleFillDemo('pos.ramesh@snsrice.com', '1234')}
              className="w-full p-2.5 rounded-xl bg-slate-900 border border-slate-800 hover:border-amber-500/50 text-left transition-colors flex items-center justify-between cursor-pointer"
            >
              <div>
                <span className="font-bold text-white block text-xs">Ramesh Varma (Counter Staff)</span>
                <span className="text-[11px] text-slate-400">ID: EMP-POS-003 • PIN: 1234</span>
              </div>
              <span className="text-[11px] font-bold text-amber-400 bg-amber-500/10 px-2 py-1 rounded-lg">
                Auto Fill
              </span>
            </button>
          </div>

          {/* Admin OS Link */}
          <div className="text-center pt-1">
            <button
              type="button"
              onClick={() => navigate('/admin/login')}
              className="text-xs text-slate-400 hover:text-white transition-colors cursor-pointer"
            >
              Admin or Store Owner? Switch to <span className="text-amber-400 font-semibold underline underline-offset-2">Admin Login →</span>
            </button>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="p-4 text-center text-xs text-slate-500 z-10">
        SNS Foods · Counter
      </footer>
    </div>
  );
};
