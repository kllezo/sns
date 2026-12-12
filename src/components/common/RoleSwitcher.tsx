import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { UserRole } from '../../types/database';

const ROLES: { id: UserRole; label: string; badge: string; color: string }[] = [
  { id: 'OWNER', label: 'Owner (Suresh Sharma)', badge: 'Full Control', color: 'bg-purple-100 text-purple-800 border-purple-300' },
  { id: 'ADMIN', label: 'Admin (Praveen)', badge: 'Operations', color: 'bg-blue-100 text-blue-800 border-blue-300' },
  { id: 'MANAGER', label: 'Manager', badge: 'Sales & Stock', color: 'bg-emerald-100 text-emerald-800 border-emerald-300' },
  { id: 'SALES_STAFF', label: 'Sales / POS (Ramesh)', badge: 'POS Terminal', color: 'bg-amber-100 text-amber-800 border-amber-300' },
  { id: 'WAREHOUSE_STAFF', label: 'Warehouse (Chandra)', badge: 'Stock & Batches', color: 'bg-orange-100 text-orange-800 border-orange-300' },
  { id: 'CUSTOMER', label: 'Customer (Retail/B2B)', badge: 'Storefront', color: 'bg-slate-100 text-slate-800 border-slate-300' },
];

export const RoleSwitcher: React.FC = () => {
  const { currentRole, switchRole } = useAuth();

  return (
    <div className="flex items-center gap-2 text-xs">
      <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-100 text-slate-700 font-medium">
        
        <span className="hidden sm:inline">Role Simulation:</span>
      </div>
      <div className="relative">
        <select
          value={currentRole}
          onChange={(e) => switchRole(e.target.value as UserRole)}
          className="appearance-none bg-white border border-slate-300 rounded-md pl-2.5 pr-8 py-1 font-semibold text-slate-800 text-xs shadow-xs hover:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 cursor-pointer"
        >
          {ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label} — [{r.badge}]
            </option>
          ))}
        </select>
        
      </div>
    </div>
  );
};
