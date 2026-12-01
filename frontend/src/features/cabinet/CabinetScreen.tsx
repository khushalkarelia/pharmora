import React, { useState, useEffect, useMemo } from 'react';
import {
  Package,
  Plus,
  Trash2,
  Calendar,
  AlertCircle,
  CheckCircle,
  Clock,
  X,
  Search,
  ShieldAlert,
  ArrowUpDown
} from 'lucide-react';
import { pharmoraApi, CabinetItem, Medicine } from '../../services/api';
import { detectAllergyConflict } from '../../utils/userProfile';

interface CabinetScreenProps {
  prefillMedicine?: Medicine | null;
  onCheckInteractions?: (medicineNames: string[]) => void;
}

export const CabinetScreen: React.FC<CabinetScreenProps> = ({
  prefillMedicine,
  onCheckInteractions,
}) => {
  const [items, setItems] = useState<CabinetItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddModal, setShowAddModal] = useState(false);

  // Search, filter & sort
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'expired' | 'expiring_soon' | 'low_stock' | 'safe'>('all');
  const [sortBy, setSortBy] = useState<'expiry' | 'name' | 'quantity'>('expiry');

  // New item form state
  const [customName, setCustomName] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [expiryDate, setExpiryDate] = useState('');
  const [storageNotes, setStorageNotes] = useState('');
  const [formError, setFormError] = useState('');

  const loadCabinet = () => {
    setLoading(true);
    pharmoraApi
      .getCabinet()
      .then((data) => {
        setItems(data);
        setLoading(false);
      })
      .catch((err) => {
        console.error(err);
        setLoading(false);
      });
  };

  useEffect(() => {
    loadCabinet();
  }, []);

  useEffect(() => {
    if (prefillMedicine) {
      setCustomName(
        `${prefillMedicine.brand_name}${prefillMedicine.strength ? ` (${prefillMedicine.strength})` : ''}`
      );
      setQuantity(10);
      setStorageNotes(
        prefillMedicine.manufacturer
          ? `Mfg: ${prefillMedicine.manufacturer}`
          : 'Store in a cool, dry place'
      );
      setShowAddModal(true);
    }
  }, [prefillMedicine]);

  const handleAddItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim() || !expiryDate) {
      setFormError('Please enter both medicine name and expiry date.');
      return;
    }

    try {
      await pharmoraApi.addToCabinet({
        custom_name: customName.trim(),
        medicine_id: prefillMedicine?.id,
        quantity: Math.max(1, quantity),
        expiry_date: expiryDate,
        storage_notes: storageNotes.trim() || undefined,
      });

      setShowAddModal(false);
      setCustomName('');
      setQuantity(1);
      setExpiryDate('');
      setStorageNotes('');
      setFormError('');
      loadCabinet();
    } catch (err: any) {
      setFormError(err.message || 'Error adding to cabinet.');
    }
  };

  const handleUpdateQuantity = async (item: CabinetItem, newQty: number) => {
    if (newQty < 1) return;
    try {
      await pharmoraApi.updateCabinetItem(item.id, { quantity: newQty });
      setItems((prev) =>
        prev.map((i) =>
          i.id === item.id ? { ...i, quantity: newQty, is_low_stock: newQty <= 2 } : i
        )
      );
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteItem = async (itemId: string) => {
    if (!window.confirm('Remove this medicine from your personal cabinet?')) return;
    try {
      await pharmoraApi.deleteCabinetItem(itemId);
      setItems((prev) => prev.filter((i) => i.id !== itemId));
    } catch (err) {
      console.error(err);
    }
  };

  const filteredItems = useMemo(() => {
    let list = items.filter((item) => {
      const q = searchQuery.trim().toLowerCase();
      const matchesSearch =
        !q ||
        item.custom_name.toLowerCase().includes(q) ||
        (item.storage_notes || '').toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (statusFilter === 'expired') return item.expiry_status === 'expired';
      if (statusFilter === 'expiring_soon') return item.expiry_status === 'expiring_soon';
      if (statusFilter === 'low_stock') return item.is_low_stock;
      if (statusFilter === 'safe') return item.expiry_status === 'safe';
      return true;
    });

    list = [...list].sort((a, b) => {
      if (sortBy === 'name') return a.custom_name.localeCompare(b.custom_name);
      if (sortBy === 'quantity') return a.quantity - b.quantity;
      return a.days_until_expiry - b.days_until_expiry;
    });

    return list;
  }, [items, searchQuery, statusFilter, sortBy]);

  const getStatusBadge = (status: string, daysLeft: number) => {
    if (status === 'expired') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-red-100 text-red-700 border border-red-200">
          <AlertCircle className="w-3.5 h-3.5 text-red-600" />
          <span>Expired ({Math.abs(daysLeft)}d ago)</span>
        </span>
      );
    } else if (status === 'expiring_soon') {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-amber-100 text-amber-800 border border-amber-200">
          <Clock className="w-3.5 h-3.5 text-amber-600" />
          <span>Expiring in {daysLeft} days</span>
        </span>
      );
    } else {
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase bg-emerald-100 text-emerald-700 border border-emerald-200">
          <CheckCircle className="w-3.5 h-3.5 text-emerald-600" />
          <span>Valid ({daysLeft} days left)</span>
        </span>
      );
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Controls Card */}
      <div className="rounded-[24px] bg-white/95 backdrop-blur-md p-6 shadow-xl border border-white/60 space-y-4">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-[#EBF0FC] text-[#3F62D4] mb-2 uppercase tracking-wider">
              <Package className="w-3.5 h-3.5" />
              <span>Feature 4: Personal Medicine Cabinet</span>
            </div>
            <h2 className="text-[20px] font-bold text-[#1E293B] tracking-tight">
              Personal Medicine Cabinet
            </h2>
            <p className="text-[13px] text-[#64748B]">
              Track your home medicine inventory, expiry countdowns, low-stock alerts, and check stored medicines for interactions.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {onCheckInteractions && items.length >= 2 && (
              <button
                type="button"
                onClick={() => onCheckInteractions(items.map((i) => i.custom_name))}
                className="px-4 py-2.5 rounded-xl bg-[#FEF3C7] hover:bg-[#FDE68A] text-[#92400E] text-[12px] font-bold transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <ShieldAlert className="w-4 h-4" />
                <span>Check Cabinet Interactions</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2.5 rounded-xl bg-[#3E62D8] text-white text-[12.5px] font-bold shadow-md hover:bg-[#2B4FC2] transition-colors cursor-pointer flex items-center gap-2"
            >
              <Plus className="w-4 h-4" />
              <span>Add Medicine</span>
            </button>
          </div>
        </div>

        {/* Search, Filter & Sort Toolbar */}
        <div className="pt-3 border-t border-gray-100 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search cabinet medicines or storage notes..."
              className="w-full pl-10 pr-8 py-2 rounded-xl bg-[#F8FAFD] border border-gray-200 text-[12.5px] text-[#1E293B] focus:outline-none focus:ring-1 focus:ring-[#3E62D8]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'all', label: `All (${items.length})` },
                { id: 'expired', label: 'Expired' },
                { id: 'expiring_soon', label: 'Expiring Soon' },
                { id: 'low_stock', label: 'Low Stock' },
                { id: 'safe', label: 'Valid' },
              ] as const
            ).map((pill) => (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                className={`px-3 py-1 rounded-full text-[11.5px] font-bold cursor-pointer transition-colors ${
                  statusFilter === pill.id
                    ? 'bg-[#3E62D8] text-white'
                    : 'bg-[#F0F4FC] text-[#5A6482] hover:bg-[#E2ECFD]'
                }`}
              >
                {pill.label}
              </button>
            ))}

            <div className="flex items-center gap-1 ml-1">
              <ArrowUpDown className="w-3.5 h-3.5 text-gray-400" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as any)}
                className="text-[11.5px] font-bold text-[#2A3558] bg-[#F0F4FC] border border-[#D5E1F8] rounded-xl px-2.5 py-1 cursor-pointer focus:outline-none"
              >
                <option value="expiry">Expiry Soonest</option>
                <option value="name">Name (A-Z)</option>
                <option value="quantity">Stock Lowest</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-36 rounded-[22px] bg-white/70 animate-pulse border border-white/40" />
          ))}
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-[24px] bg-white/90 backdrop-blur-md p-10 text-center shadow-lg border border-white/50">
          <Package className="w-12 h-12 text-[#9BB3F5] mx-auto mb-3" />
          <h3 className="text-[16px] font-bold text-[#1E293B]">
            {items.length === 0 ? 'Your Cabinet is Empty' : 'No Matching Medicines'}
          </h3>
          <p className="text-[13px] text-[#64748B] mt-1 max-w-sm mx-auto">
            {items.length === 0
              ? 'Keep track of your strips, syrups, and tablets by clicking "Add Medicine" above.'
              : 'Try clearing your search query or switching status filter.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredItems.map((item) => {
            const allergyHits = detectAllergyConflict([item.custom_name, item.storage_notes]);
            return (
              <div
                key={item.id}
                className={`rounded-[22px] bg-white/95 backdrop-blur-md p-5 shadow-lg border transition-all flex flex-col justify-between ${
                  item.expiry_status === 'expired'
                    ? 'border-red-300 bg-red-50/30'
                    : item.expiry_status === 'expiring_soon'
                    ? 'border-amber-300'
                    : allergyHits.length > 0
                    ? 'border-red-300'
                    : 'border-white/60'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-[17px] font-bold text-[#1E293B]">{item.custom_name}</h3>
                      <div className="flex items-center gap-2 mt-1">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        <span className="text-[12px] text-gray-500">Exp: {item.expiry_date}</span>
                      </div>
                    </div>
                    <div>{getStatusBadge(item.expiry_status, item.days_until_expiry)}</div>
                  </div>

                  {allergyHits.length > 0 && (
                    <div className="mt-2 p-2 rounded-lg bg-red-50 border border-red-200 text-red-800 text-[11.5px] font-semibold flex items-center gap-1.5">
                      <ShieldAlert className="w-3.5 h-3.5 text-red-600 shrink-0" />
                      <span>Allergy Guard Alert: Matches {allergyHits.join(', ')}</span>
                    </div>
                  )}

                  {item.storage_notes && (
                    <p className="mt-2 text-[12px] text-gray-600 bg-gray-50 p-2 rounded-lg">
                      {item.storage_notes}
                    </p>
                  )}

                  {item.expiry_status === 'expired' && (
                    <div className="mt-2 p-2 rounded-lg bg-red-50 text-red-800 text-[11.5px] font-medium">
                      Expired: Do not consume. Dispose responsibly per local pharmacy protocols.
                    </div>
                  )}
                </div>

                {/* Quantity Controls & Delete */}
                <div className="mt-4 pt-3 border-t border-gray-100 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-[12px] font-semibold text-gray-500">Units:</span>
                    <div className="flex items-center border border-gray-200 rounded-lg overflow-hidden bg-white">
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(item, item.quantity - 1)}
                        disabled={item.quantity <= 1}
                        className="px-2.5 py-1 text-gray-600 hover:bg-gray-100 disabled:opacity-30 cursor-pointer"
                      >
                        -
                      </button>
                      <span className="px-3 py-1 text-[13px] font-bold text-[#1E293B]">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleUpdateQuantity(item, item.quantity + 1)}
                        className="px-2.5 py-1 text-gray-600 hover:bg-gray-100 cursor-pointer"
                      >
                        +
                      </button>
                    </div>
                    {item.is_low_stock && (
                      <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                        Low Stock
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteItem(item.id)}
                    title="Remove from cabinet"
                    className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Add Medicine Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-fade-in">
          <div className="w-full max-w-md rounded-[28px] bg-white p-6 sm:p-8 shadow-2xl border border-gray-100">
            <div className="flex items-center justify-between pb-4 border-b border-gray-100">
              <h3 className="text-[18px] font-bold text-[#1E293B]">Add to Medicine Cabinet</h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 text-gray-400 hover:text-gray-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-3 p-2.5 rounded-xl bg-red-50 text-red-700 text-[12px] font-medium">
                {formError}
              </div>
            )}

            <form onSubmit={handleAddItem} className="mt-4 space-y-4 text-[13px]">
              <div>
                <label className="block font-semibold text-[#1E293B] mb-1">
                  Medicine Name / Brand
                </label>
                <input
                  type="text"
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g. Paracetamol 500mg, Omez 20mg"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-[#1E293B] mb-1">
                    Quantity (Units)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) || 1)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-[#1E293B] mb-1">Expiry Date</label>
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-[#1E293B] mb-1">
                  Storage Notes (Optional)
                </label>
                <input
                  type="text"
                  value={storageNotes}
                  onChange={(e) => setStorageNotes(e.target.value)}
                  placeholder="e.g. Store in refrigerator, Keep away from light"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-200 text-[#1E293B] focus:outline-none focus:ring-2 focus:ring-[#3F63D6]/30"
                />
              </div>

              <div className="pt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-gray-100 text-gray-700 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#3E62D8] text-white font-semibold hover:bg-[#2B4FC2] cursor-pointer"
                >
                  Save Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
