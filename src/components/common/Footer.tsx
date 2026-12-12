import React from 'react';
import { useRouter } from '../../context/RouterContext';

export const Footer: React.FC = () => {
  const { navigate } = useRouter();

  return (
    <footer className="bg-stone-900 text-stone-300 py-16 border-t border-stone-800 text-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8">
        {/* Brand Col */}
        <div className="lg:col-span-2 space-y-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-700 flex items-center justify-center text-white font-bold text-lg">
              SNS
            </div>
            <div>
              <span className="font-bold text-white text-base font-heading block">
                SNS Foods
              </span>
              <span className="text-stone-300 text-xs">
                Rice and kitchen staples
              </span>
            </div>
          </div>

          <p className="text-stone-300 text-xs leading-relaxed max-w-sm">
            Rice, dals, oils and atta from Nizamabad, packed and delivered across Telangana.
          </p>

          <div className="pt-2 text-xs text-stone-300 space-y-1">
            <p>FSSAI Food Safety Reg: 13622011000492</p>
            <p>GSTIN: 36AABCS4455P1Z9</p>
          </div>
        </div>

        {/* Categories Col */}
        <div className="space-y-3">
          <h4 className="font-bold text-white text-xs">
            Shop groceries
          </h4>
          <ul className="space-y-2 text-stone-300">
            <li>
              <button onClick={() => navigate('/rice')} className="hover:text-amber-400 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-amber-400">
                Aged Sona Masoori
              </button>
            </li>
            <li>
              <button onClick={() => navigate('/pulses')} className="hover:text-amber-400 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-amber-400">
                Unpolished pulses
              </button>
            </li>
            <li>
              <button onClick={() => navigate('/oils')} className="hover:text-amber-400 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-amber-400">
                Cold pressed oils
              </button>
            </li>
            <li>
              <button onClick={() => navigate('/flours')} className="hover:text-amber-400 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-amber-400">
                Chakki atta flours
              </button>
            </li>
            <li>
              <button onClick={() => navigate('/spices')} className="hover:text-amber-400 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-amber-400">
                Spices and seasonings
              </button>
            </li>
            <li>
              <button onClick={() => navigate('/groceries')} className="hover:text-amber-400 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-amber-400">
                All daily staples
              </button>
            </li>
          </ul>
        </div>

        {/* Customer Care Col */}
        <div className="space-y-3">
          <h4 className="font-bold text-white text-xs">
            Customer help
          </h4>
          <ul className="space-y-2 text-stone-300">
            <li>
              <button onClick={() => navigate('/orders')} className="hover:text-amber-400 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-amber-400">
                Track my order
              </button>
            </li>
            <li>
              <button onClick={() => navigate('/account')} className="hover:text-amber-400 transition-colors cursor-pointer text-left focus-visible:outline-2 focus-visible:outline-amber-400">
                My account
              </button>
            </li>
            <li>
              <span className="text-stone-300">Dispatch in 24 to 48 hours</span>
            </li>
            <li>
              <span className="text-stone-300">Return and refund terms</span>
            </li>
            <li>
              <span className="text-stone-300">Customer terms</span>
            </li>
            <li>
              <span className="text-stone-300">Privacy policy</span>
            </li>
          </ul>
        </div>

        {/* Contact & Godown Desk */}
        <div className="space-y-3">
          <h4 className="font-bold text-white text-xs">
            Helpdesk
          </h4>
          <div className="space-y-2.5 text-stone-300 text-xs">
            <div className="flex items-center gap-2">
              
              <span>+91 98490 12345 / 23456</span>
            </div>
            <div className="flex items-center gap-2">
              
              <span>care@snsfood.com</span>
            </div>
            <div className="flex items-start gap-2">
              
              <span>Plot 48 to 52, Agro Industrial Corridor, Nizamabad, PIN 503001</span>
            </div>
            <div className="pt-1 text-xs text-stone-300">
              Hours: Mon to Sat, 8:00 AM to 8:00 PM
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 mt-12 border-t border-stone-800 flex flex-col sm:flex-row justify-between items-center text-xs text-stone-300 gap-3">
        <p>© 2026 SNS Foods. All rights reserved.</p>
        <div className="flex items-center gap-4">
          <span>UPI, card and cash on delivery</span>
          <span>Easy returns on damaged packs</span>
        </div>
      </div>
    </footer>
  );
};
