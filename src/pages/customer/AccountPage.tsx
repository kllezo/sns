import React, { useState } from 'react';
import { db } from '../../services/db';
import { useRouter } from '../../context/RouterContext';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { User, LogOut, ChevronRight, Plus, Trash2 } from 'lucide-react';
import { formatVariantPackLabel } from '../../utils/formatters';

export const AccountPage: React.FC = () => {
  const { navigate } = useRouter();
  const { currentProfile } = useAuth();
  const { addItem, setIsCartOpen } = useCart();
  const orders = db.getHydratedOrders();

  const [activeTab, setActiveTab] = useState<'profile' | 'addresses' | 'orders'>('profile');
  
  // Profile Form State
  const [fullName, setFullName] = useState(currentProfile.full_name);
  const [phone, setPhone] = useState(currentProfile.phone || '+91 98490 12345');
  const [email, setEmail] = useState(currentProfile.email || 'customer@snsfood.com');
  const [profileSaved, setProfileSaved] = useState(false);

  // Address Form State
  const [addresses, setAddresses] = useState([
    {
      id: 'addr-1',
      title: 'Home Address',
      line: 'Flat 402, Sai Residency, Bodhan Main Road',
      city: 'Nizamabad',
      pincode: '503001',
      isDefault: true,
    },
    {
      id: 'addr-2',
      title: 'Office / Secondary',
      line: 'Shop 14, Commercial Complex, KPHB Colony',
      city: 'Hyderabad',
      pincode: '500072',
      isDefault: false,
    },
  ]);
  const [isAddingAddress, setIsAddingAddress] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newLine, setNewLine] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newPincode, setNewPincode] = useState('');

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileSaved(true);
    setTimeout(() => setProfileSaved(false), 2500);
  };

  const handleAddAddress = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLine.trim() || !newCity.trim() || !newPincode.trim()) return;

    const newAddr = {
      id: `addr-${Date.now()}`,
      title: newTitle.trim() || 'Delivery Address',
      line: newLine.trim(),
      city: newCity.trim(),
      pincode: newPincode.trim(),
      isDefault: addresses.length === 0,
    };

    setAddresses([...addresses, newAddr]);
    setIsAddingAddress(false);
    setNewTitle('');
    setNewLine('');
    setNewCity('');
    setNewPincode('');
  };

  const handleDeleteAddress = (id: string) => {
    setAddresses(addresses.filter((a) => a.id !== id));
  };

  const handleSetDefaultAddress = (id: string) => {
    setAddresses(
      addresses.map((a) => ({
        ...a,
        isDefault: a.id === id,
      }))
    );
  };

  const handleReorder = (order: typeof orders[0]) => {
    order.items.forEach((item) => {
      addItem(item.variant, item.quantity);
    });
    setIsCartOpen(true);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-6 pb-28">
      <div>
        <h1 className="text-2xl sm:text-3xl font-semibold text-slate-900 tracking-tight font-heading">
          My Account
        </h1>
        <p className="text-xs text-slate-500 mt-1">
          Manage your personal details, delivery addresses, and past grocery orders.
        </p>
      </div>

      {/* Mobile User Card & Tab Switcher (md:hidden) */}
      <div className="md:hidden space-y-3">
        <div className="p-4 bg-white rounded-2xl border border-slate-200/90 shadow-xs flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 rounded-xl bg-amber-600 text-white font-semibold text-base flex items-center justify-center shadow-xs shrink-0">
              {fullName.charAt(0)}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-sm truncate">
                {fullName}
              </h3>
              <p className="text-xs text-slate-500 truncate">{phone}</p>
            </div>
          </div>
          <button
            onClick={() => navigate('/login')}
            className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors shrink-0 touch-target cursor-pointer"
            title="Sign Out"
          >
            <LogOut className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Segmented Mobile Tabs */}
        <div className="grid grid-cols-3 gap-1.5 p-1.5 bg-slate-100 rounded-2xl">
          <button
            type="button"
            data-account-tab="profile"
            onClick={() => setActiveTab('profile')}
            className={`py-2 px-2 rounded-xl text-xs font-bold text-center transition-all cursor-pointer ${
 activeTab === 'profile'
 ? 'bg-white text-amber-900 shadow-xs'
 : 'text-slate-600 hover:text-slate-900'
 }`}
          >
            Profile
          </button>
          <button
            type="button"
            data-account-tab="addresses"
            onClick={() => setActiveTab('addresses')}
            className={`py-2 px-2 rounded-xl text-xs font-bold text-center transition-all cursor-pointer ${
 activeTab === 'addresses'
 ? 'bg-white text-amber-900 shadow-xs'
 : 'text-slate-600 hover:text-slate-900'
 }`}
          >
            Addresses
          </button>
          <button
            type="button"
            data-account-tab="orders"
            onClick={() => setActiveTab('orders')}
            className={`py-2 px-2 rounded-xl text-xs font-bold text-center transition-all flex items-center justify-center gap-1 cursor-pointer ${
 activeTab === 'orders'
 ? 'bg-white text-amber-900 shadow-xs'
 : 'text-slate-600 hover:text-slate-900'
 }`}
          >
            <span>Orders</span>
            <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
 activeTab === 'orders' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'
 }`}>
              {orders.length}
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-6 lg:gap-8 items-start">
        {/* Desktop Sidebar (hidden md:block 4 cols) */}
        <aside className="hidden md:block md:col-span-4 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-5 space-y-2">
          {/* User Brief */}
          <div className="p-4 bg-slate-50 rounded-2xl flex items-center gap-3 mb-4">
            <div className="w-12 h-12 rounded-2xl bg-amber-600 text-white font-semibold text-lg flex items-center justify-center shadow-xs">
              {fullName.charAt(0)}
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 text-sm truncate">
                {fullName}
              </h3>
              <p className="text-xs text-slate-500 truncate">{phone}</p>
            </div>
          </div>

          <button
            onClick={() => setActiveTab('profile')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
 activeTab === 'profile'
 ? 'bg-amber-600 text-white shadow-xs'
 : 'text-slate-700 hover:bg-slate-50'
 }`}
          >
            <div className="flex items-center gap-2.5">
              
              <span>Personal Profile</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 opacity-60" />
          </button>

          <button
            onClick={() => setActiveTab('addresses')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
 activeTab === 'addresses'
 ? 'bg-amber-600 text-white shadow-xs'
 : 'text-slate-700 hover:bg-slate-50'
 }`}
          >
            <div className="flex items-center gap-2.5">
              
              <span>Saved Addresses</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 opacity-60" />
          </button>

          <button
            onClick={() => setActiveTab('orders')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-2xl text-xs font-bold transition-all cursor-pointer ${
 activeTab === 'orders'
 ? 'bg-amber-600 text-white shadow-xs'
 : 'text-slate-700 hover:bg-slate-50'
 }`}
          >
            <div className="flex items-center gap-2.5">
              
              <span>My Orders</span>
            </div>
            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
 activeTab === 'orders' ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-600'
 }`}>
              {orders.length}
            </span>
          </button>

          <div className="pt-2 border-t border-slate-100">
            <button
              onClick={() => navigate('/login')}
              className="w-full flex items-center gap-2.5 px-4 py-3 rounded-2xl text-xs font-bold text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
            >
              
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Right Content Area (col-span-1 md:col-span-8) */}
        <div className="col-span-1 md:col-span-8 bg-white rounded-2xl border border-slate-200/90 shadow-xs p-4 sm:p-8 space-y-6">
          {/* 1. Profile Tab */}
          {activeTab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900 font-heading">
                  Personal Profile Information
                </h2>
                {profileSaved && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 animate-in fade-in">
                    
                    <span>Saved!</span>
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="text-slate-500 font-medium block mb-1">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 font-semibold focus:outline-none focus:border-amber-500 min-h-[44px]"
                    required
                  />
                </div>

                <div>
                  <label className="text-slate-500 font-medium block mb-1">Mobile Number</label>
                  <input
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 font-semibold focus:outline-none focus:border-amber-500 min-h-[44px]"
                    required
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="text-slate-500 font-medium block mb-1">Email Address</label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-slate-800 font-semibold focus:outline-none focus:border-amber-500 min-h-[44px]"
                    required
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  className="px-6 py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer min-h-[44px] flex items-center justify-center"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>
          )}

          {/* 2. Addresses Tab */}
          {activeTab === 'addresses' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="text-lg font-bold text-slate-900 font-heading">
                  Saved Delivery Addresses
                </h2>
                {!isAddingAddress && (
                  <button
                    type="button"
                    onClick={() => setIsAddingAddress(true)}
                    className="px-3.5 py-2 bg-amber-50 text-amber-800 hover:bg-amber-100 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer min-h-[40px]"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add New Address</span>
                  </button>
                )}
              </div>

              {/* Add Address Form */}
              {isAddingAddress && (
                <form onSubmit={handleAddAddress} className="p-4 sm:p-5 rounded-2xl bg-amber-50/50 border border-amber-200 space-y-4">
                  <h3 className="font-bold text-xs text-amber-950 uppercase tracking-wider">
                    New Delivery Address
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="text-slate-600 block mb-1 font-medium">Address Title</label>
                      <input
                        type="text"
                        placeholder="e.g. Home, Office"
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500 min-h-[40px]"
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-1 font-medium">PIN Code *</label>
                      <input
                        type="text"
                        placeholder="e.g. 500072"
                        value={newPincode}
                        onChange={(e) => setNewPincode(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500 min-h-[40px]"
                        required
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <label className="text-slate-600 block mb-1 font-medium">Street / Flat / Colony *</label>
                      <input
                        type="text"
                        placeholder="House no, Street name, Landmark"
                        value={newLine}
                        onChange={(e) => setNewLine(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500 min-h-[40px]"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-slate-600 block mb-1 font-medium">City / District *</label>
                      <input
                        type="text"
                        placeholder="e.g. Hyderabad"
                        value={newCity}
                        onChange={(e) => setNewCity(e.target.value)}
                        className="w-full bg-white border border-slate-200 rounded-xl px-3 py-2 text-slate-800 focus:outline-none focus:border-amber-500 min-h-[40px]"
                        required
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="submit"
                      className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer min-h-[40px]"
                    >
                      Save Address
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsAddingAddress(false)}
                      className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-700 font-bold text-xs rounded-xl transition-colors cursor-pointer min-h-[40px]"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}

              {/* Address List */}
              <div className="space-y-3">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/50 flex flex-col sm:flex-row justify-between sm:items-center gap-3"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900 text-xs">{addr.title}</span>
                        {addr.isDefault && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800">
                            Default Address
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-600">{addr.line}</p>
                      <p className="text-xs text-slate-500">{addr.city} - {addr.pincode}</p>
                    </div>

                    <div className="flex items-center gap-2">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultAddress(addr.id)}
                          className="text-xs font-semibold text-slate-600 hover:text-amber-800 px-2 py-1 rounded-lg hover:bg-slate-100 transition-colors"
                        >
                          Make Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteAddress(addr.id)}
                        className="text-xs font-semibold text-rose-600 hover:text-rose-700 p-1.5 rounded-lg hover:bg-rose-50 transition-colors"
                        title="Delete Address"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 3. Orders Tab (Inline inside Account context!) */}
          {activeTab === 'orders' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-lg font-bold text-slate-900 font-heading">
                    My Order History
                  </h2>
                  <p className="text-xs text-slate-500">
                    Review your past orders or track delivery status in real-time
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/orders')}
                  className="px-3.5 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs rounded-xl flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                >
                  <span>Full Tracking Cockpit</span>
                  
                </button>
              </div>

              {orders.length === 0 ? (
                <div className="p-8 sm:p-12 text-center text-slate-400 space-y-3">
                  
                  <div>
                    <h3 className="font-bold text-slate-800 text-sm">No Orders Yet</h3>
                    <p className="text-xs text-slate-500 mt-1">
                      Once you place an order, you can review it and reorder directly from here.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/groceries')}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs rounded-xl shadow-xs transition-colors cursor-pointer"
                  >
                    Browse Groceries
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((ord) => (
                    <div
                      key={ord.id}
                      className="p-4 sm:p-5 rounded-2xl border border-slate-200 bg-slate-50/50 hover:bg-white hover:border-amber-200 transition-all space-y-3 shadow-2xs"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-xs text-slate-900 font-heading">
                            {ord.id}
                          </span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            {new Date(ord.created_at).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
 ord.status === 'DELIVERED'
 ? 'bg-emerald-100 text-emerald-800'
 : ord.status === 'OUT_FOR_DELIVERY'
 ? 'bg-blue-100 text-blue-800'
 : 'bg-amber-100 text-amber-800'
 }`}>
                            {ord.status.replace(/_/g, ' ')}
                          </span>
                        </div>
                      </div>

                      {/* Items List */}
                      <div className="space-y-1.5">
                        {ord.items.map((item, idx) => (
                          <div key={idx} className="flex items-center justify-between text-xs">
                            <span className="text-slate-700 truncate max-w-[70%]">
                              <span className="font-bold tabular-nums text-slate-900">{item.quantity}×</span>{' '}
                              <span className="font-semibold text-slate-900">{item.variant.product?.name}</span>{' '}
                              <span className="text-slate-500">({formatVariantPackLabel(item.variant, (item.variant.product as any)?.category)})</span>
                            </span>
                            <span className="font-semibold text-slate-900 tabular-nums shrink-0">
                              ₹{(item.unit_price * item.quantity).toLocaleString('en-IN')}
                            </span>
                          </div>
                        ))}
                      </div>

                      {/* Order Footer & Actions */}
                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                        <div>
                          <span className="text-slate-500 font-medium">Total Paid: </span>
                          <span className="font-semibold text-slate-900 text-sm tabular-nums">
                            ₹{ord.total_amount.toLocaleString('en-IN')}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleReorder(ord)}
                            className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 font-bold text-xs rounded-xl flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            
                            <span>Reorder</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate('/orders')}
                            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs rounded-xl flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            
                            <span>Track</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
