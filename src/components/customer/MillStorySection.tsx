import React from 'react';
import { MapPin, Phone, Mail, Clock, Award, ShieldCheck, Truck, Factory } from 'lucide-react';

export const MillStorySection: React.FC = () => {
  return (
    <section className="bg-slate-900 text-white py-16 px-4 sm:px-6 lg:px-8 rounded-3xl my-12 border border-slate-800">
      <div className="max-w-6xl mx-auto space-y-12">
        {/* Heritage Header */}
        <div className="text-center max-w-3xl mx-auto space-y-3">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-400 text-xs font-bold uppercase tracking-wider border border-amber-500/30">
            <Factory className="w-3.5 h-3.5" />
            Mill & Processing Heritage
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold tracking-tight font-heading">
            SNS Rice Mills & Wholesale Hub
          </h2>
          <p className="text-slate-400 text-sm leading-relaxed">
            Founded with a commitment to pure grains, SNS stands for unmatched milling consistency. Sourced straight from the paddy cultivators of Nizamabad and Godavari delta belts, aged in humidity-controlled silos, and processed through high-precision Japanese Sortex machinery.
          </p>
        </div>

        {/* Feature Grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-white">Old-harvest guarantee</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every bag of SNS Sona Masoori is aged naturally for a minimum of 12 months. Aged rice yields up to 2.5× cooked volume and cooks fluffy without stickiness.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-white">Multi-Stage Optical Sortex</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Dual-pass high-resolution optical sortex technology ensures zero discolored grains, no stones, and spotless grain uniformity.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-slate-800/60 border border-slate-700/60 space-y-3">
            <div className="w-10 h-10 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center">
              <Truck className="w-5 h-5" />
            </div>
            <h3 className="font-bold text-base text-white">Wholesale Logistics Fleet</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Dedicated lorry and mini-truck fleet supplying supermarkets, catering hubs, and retailers across Telangana and Andhra Pradesh with guaranteed 24-hour turnaround.
            </p>
          </div>
        </div>

        {/* Factory Contact & Location Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-6 border-t border-slate-800">
          <div className="bg-slate-800/40 p-6 rounded-2xl border border-slate-700/40 space-y-3">
            <h4 className="font-bold text-sm text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              Mill & Central Warehouse Location
            </h4>
            <div className="text-xs text-slate-300 space-y-1">
              <p className="font-bold text-white text-sm">SNS Modern Rice Millers & Grain Processors</p>
              <p>Plot 48-52, Agro Industrial Corridor, Bodhan Highway</p>
              <p>Nizamabad District, Telangana - 503001, India</p>
              <p className="text-slate-400 pt-1">
                Landmark: Opposite Agro Marketing Committee Depot
              </p>
            </div>
          </div>

          <div className="bg-slate-800/40 p-6 rounded-2xl border border-slate-700/40 space-y-3">
            <h4 className="font-bold text-sm text-amber-400 uppercase tracking-wider flex items-center gap-2">
              <Clock className="w-4 h-4" />
              Operating Hours & Commercial Desk
            </h4>
            <div className="text-xs text-slate-300 space-y-2">
              <div className="flex justify-between">
                <span>Mill Dispatch Godown:</span>
                <span className="font-bold text-white">Mon – Sat: 6:00 AM – 9:00 PM</span>
              </div>
              <div className="flex justify-between">
                <span>Wholesale Desk Hotline:</span>
                <span className="font-bold text-amber-400">+91 98490 12345 / +91 98490 23456</span>
              </div>
              <div className="flex justify-between">
                <span>Commercial Inquiries:</span>
                <span className="text-white">wholesale@snsrice.com</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
