import React, { useState } from 'react';
import { useRouter } from '../../context/RouterContext';
import { Phone } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const { navigate } = useRouter();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [otp, setOtp] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const handleSendOtp = (e: React.FormEvent) => {
    e.preventDefault();
    if (phoneNumber.length >= 10) {
      setOtpSent(true);
    }
  };

  const handleVerifyOtp = (e: React.FormEvent) => {
    e.preventDefault();
    setIsSuccess(true);
    setTimeout(() => {
      navigate('/account');
    }, 900);
  };

  return (
    <div className="max-w-md mx-auto py-16 px-4">
      <div className="bg-white rounded-2xl border border-slate-200/90 shadow-sm p-8 space-y-6 text-center">
        {/* Brand */}
        <div className="w-14 h-14 rounded-2xl bg-amber-600 text-white font-semibold text-xl flex items-center justify-center mx-auto shadow-sm">
          SNS
        </div>

        <div>
          <h1 className="text-2xl font-semibold text-slate-900 font-heading">
            Welcome to SNS Groceries
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            Log in with your mobile number for faster checkout and order tracking
          </p>
        </div>

        {isSuccess ? (
          <div className="p-6 bg-emerald-50 rounded-2xl text-emerald-800 space-y-2">
            
            <h3 className="font-bold text-sm">Login Successful</h3>
            <p className="text-xs text-emerald-700">Redirecting to your account...</p>
          </div>
        ) : !otpSent ? (
          <form onSubmit={handleSendOtp} className="space-y-4 text-left">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Mobile Number
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-xs font-bold text-slate-500">
                  +91
                </span>
                <input
                  type="tel"
                  required
                  placeholder="98490 12345"
                  value={phoneNumber}
                  onChange={(e) => setPhoneNumber(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-300 rounded-xl pl-12 pr-3.5 py-3 text-sm text-slate-900 font-semibold focus:outline-none focus:border-amber-500 focus:bg-white transition-all"
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-sm flex items-center justify-center gap-2 transition-all cursor-pointer"
            >
              <span>Continue with OTP</span>
              
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="space-y-4 text-left">
            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1.5">
                Enter 4-Digit OTP sent to +91 {phoneNumber}
              </label>
              <input
                type="text"
                required
                maxLength={4}
                placeholder="1 2 3 4"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-xl px-3.5 py-3 text-center tracking-wide text-lg font-semibold text-slate-900 focus:outline-none focus:border-amber-500 focus:bg-white transition-all font-mono"
              />
            </div>

            <button
              type="submit"
              className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs rounded-xl shadow-sm transition-all cursor-pointer"
            >
              Verify &amp; Sign In
            </button>

            <button
              type="button"
              onClick={() => setOtpSent(false)}
              className="w-full text-center text-xs text-slate-500 hover:text-slate-800"
            >
              Change Phone Number
            </button>
          </form>
        )}

        <div className="pt-2 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
          
          <span>Your data is confidential &amp; encrypted</span>
        </div>
      </div>
    </div>
  );
};
