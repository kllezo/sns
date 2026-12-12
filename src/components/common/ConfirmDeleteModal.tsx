import React from 'react';
import { Archive, Trash2, X, ShieldAlert } from 'lucide-react';

interface ConfirmDeleteModalProps {
  isOpen: boolean;
  title?: string;
  entityName: string;
  entityType?: string;
  hasDependencies?: boolean;
  reasons?: string[];
  onConfirmArchive?: () => void;
  onConfirmDelete?: () => void;
  onClose: () => void;
}

export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  isOpen,
  title = 'Delete Confirmation',
  entityName,
  entityType = 'record',
  hasDependencies = false,
  reasons = [],
  onConfirmArchive,
  onConfirmDelete,
  onClose,
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl max-w-md w-full shadow-sm border border-slate-200 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-9 h-9 rounded-xl flex items-center justify-center ${
 hasDependencies
 ? 'bg-amber-100 text-amber-700'
 : 'bg-rose-100 text-rose-700'
 }`}
            >
              {hasDependencies ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <Trash2 className="w-5 h-5" />
              )}
            </div>
            <div>
              <h3 className="font-semibold text-sm text-slate-900 font-heading">
                {title}
              </h3>
              <p className="text-[11px] text-slate-500">
                Action for "{entityName}"
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 space-y-4 text-xs text-slate-600">
          {hasDependencies ? (
            <div className="space-y-3">
              <div className="p-3.5 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 space-y-1.5">
                <div className="flex items-center gap-2 font-bold text-xs">
                  
                  <span>Historical Dependencies Detected</span>
                </div>
                <p className="text-[11px] text-amber-800 leading-relaxed">
                  This {entityType} is referenced in your active or past transaction records. Hard-deleting it would damage historical data integrity:
                </p>
                <ul className="list-disc list-inside text-[11px] text-amber-900/90 pl-1 space-y-0.5">
                  {reasons.map((r, i) => (
                    <li key={i}>{r}</li>
                  ))}
                </ul>
              </div>

              <p className="text-slate-600 text-xs">
                To protect audit and ledger integrity, we recommend <strong>Archiving</strong> this {entityType}. It will be hidden from new transactions while preserving all past sales, orders, and valuation history.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              <p className="text-xs text-slate-700">
                Are you sure you want to permanently delete <strong>"{entityName}"</strong>?
              </p>
              <p className="text-[11px] text-slate-500">
                This {entityType} has no active dependencies or historical records. This action is irreversible.
              </p>
            </div>
          )}
        </div>

        {/* Action Buttons */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200 hover:text-slate-900 transition-colors cursor-pointer"
          >
            Cancel
          </button>

          {hasDependencies ? (
            onConfirmArchive && (
              <button
                type="button"
                onClick={() => {
                  onConfirmArchive();
                  onClose();
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                
                <span>Archive {entityType}</span>
              </button>
            )
          ) : (
            onConfirmDelete && (
              <button
                type="button"
                onClick={() => {
                  onConfirmDelete();
                  onClose();
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-700 text-white flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete Permanently</span>
              </button>
            )
          )}
        </div>
      </div>
    </div>
  );
};
