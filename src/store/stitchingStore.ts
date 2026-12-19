import { create } from 'zustand';
import {
  StitchingCategory,
  StitchingMeasurement,
  StitchingDispatchOrder,
} from '../types';
import { api } from '../lib/api';

const INITIAL_CATEGORIES: StitchingCategory[] = [
  {
    _id: 'scat-1',
    name: 'Saree Blouse Stitching',
    slug: 'saree-blouse-stitching',
    description:
      'Precision-cut saree blouses with pre-washed 100% pure mulmul cotton lining, princess/katori darts, and piping.',
    basePrice: 450,
    estimatedTurnaroundDays: 3,
    iconName: 'Scissors',
    isActive: true,
    fields: [
      { key: 'bust', label: 'Bust / Chest Size', placeholder: 'e.g. 36', hint: 'Around the fullest part of bust' },
      { key: 'length', label: 'Blouse Length', placeholder: 'e.g. 14.5', hint: 'From shoulder seam to bottom hem' },
      { key: 'shoulder', label: 'Shoulder Width', placeholder: 'e.g. 14', hint: 'Tip of one shoulder bone to the other' },
      { key: 'frontNeck', label: 'Front Neck Depth', placeholder: 'e.g. 6.5', hint: 'From shoulder down to front neck depth' },
      { key: 'backNeck', label: 'Back Neck Depth', placeholder: 'e.g. 9.5', hint: 'From shoulder down to back neck depth' },
      { key: 'sleeveLength', label: 'Sleeve Length', placeholder: 'e.g. 10.5', hint: 'Elbow or short sleeve length' },
      { key: 'sleeveRound', label: 'Sleeve Round / Armhole', placeholder: 'e.g. 12', hint: 'Around sleeve opening' },
      { key: 'waist', label: 'Lower Rib / Waist Band', placeholder: 'e.g. 30', hint: 'Around body directly under bust' },
      { key: 'openingStyle', label: 'Opening Style', placeholder: 'Front Hook / Back Hook / Side Zip', hint: 'Preferred opening position' },
    ],
  },
  {
    _id: 'scat-2',
    name: 'Bridal & Designer Blouses (Aari Work)',
    slug: 'bridal-designer-blouses',
    description:
      'Opulent bridal Aari & Zardozi embroidery, temple motifs, Lakshmi kasu coins, and bridal silk tailoring.',
    basePrice: 1800,
    estimatedTurnaroundDays: 7,
    iconName: 'Sparkles',
    isActive: true,
    fields: [
      { key: 'bust', label: 'Bust Around', placeholder: 'e.g. 38', hint: 'Fullest part of bust' },
      { key: 'length', label: 'Blouse Full Length', placeholder: 'e.g. 14.5', hint: 'Shoulder to bottom hem' },
      { key: 'shoulder', label: 'Shoulder Width', placeholder: 'e.g. 14.5', hint: 'Across shoulders' },
      { key: 'armhole', label: 'Armhole Circumference', placeholder: 'e.g. 14', hint: 'Around arm joint' },
      { key: 'sleeveLength', label: 'Sleeve Length', placeholder: 'e.g. 11', hint: 'Elbow length for bridal borders' },
      { key: 'sleeveRound', label: 'Sleeve Round', placeholder: 'e.g. 11.5', hint: 'At sleeve bottom' },
      { key: 'frontNeck', label: 'Front Neck Depth', placeholder: 'e.g. 7', hint: 'Deep or sweet-heart curve' },
      { key: 'backNeck', label: 'Back Neck Depth', placeholder: 'e.g. 10.5', hint: 'Deep pot / square / cutwork' },
      { key: 'lowerBand', label: 'Under Bust Waist Band', placeholder: 'e.g. 32', hint: 'Rib band circumference' },
      { key: 'embroideryNotes', label: 'Aari & Zardozi Pattern', placeholder: 'e.g. Heavy Peacock & Jhumka sleeve', hint: 'Hand embroidery specifications' },
    ],
  },
  {
    _id: 'scat-3',
    name: 'Pavadai Sattai & Pattu Pavadai',
    slug: 'pavadai-sattai-pattu-pavadai',
    description:
      'Traditional South Indian silk pattu pavadai and sattai sets for young girls with breathable cotton lining.',
    basePrice: 650,
    estimatedTurnaroundDays: 3,
    iconName: 'Heart',
    isActive: true,
    fields: [
      { key: 'childAge', label: 'Child Age / Height', placeholder: 'e.g. 5 Years (110 cm)', hint: 'Age & overall height' },
      { key: 'blouseChest', label: 'Sattai / Top Chest Size', placeholder: 'e.g. 26', hint: 'Around chest' },
      { key: 'blouseLength', label: 'Sattai / Top Length', placeholder: 'e.g. 16', hint: 'Shoulder to hip top' },
      { key: 'skirtLength', label: 'Pavadai / Skirt Length', placeholder: 'e.g. 28', hint: 'Navel to ankle bone' },
      { key: 'waist', label: 'Waist Around', placeholder: 'e.g. 24', hint: 'Around skirt waistband' },
      { key: 'shoulder', label: 'Shoulder Width', placeholder: 'e.g. 10.5', hint: 'Across back shoulders' },
      { key: 'sleeveLength', label: 'Sleeve Length', placeholder: 'e.g. 5.5', hint: 'Puff or normal sleeve' },
    ],
  },
  {
    _id: 'scat-4',
    name: "Girls' Frocks & Gowns",
    slug: 'girls-frocks-gowns',
    description:
      'Floor-length organza ball gowns, birthday party dresses, and festive silk frocks with soft can-can bounce.',
    basePrice: 850,
    estimatedTurnaroundDays: 4,
    iconName: 'Crown',
    isActive: true,
    fields: [
      { key: 'childAge', label: 'Child Age / Height', placeholder: 'e.g. 7 Years', hint: 'Approximate age & height' },
      { key: 'chest', label: 'Chest Around', placeholder: 'e.g. 28', hint: 'Around fullest part' },
      { key: 'fullLength', label: 'Full Frock Length', placeholder: 'e.g. 36', hint: 'Shoulder down to floor / knee' },
      { key: 'shoulderToWaist', label: 'Shoulder to Waist Length', placeholder: 'e.g. 11.5', hint: 'Torso length' },
      { key: 'waist', label: 'Waist Around', placeholder: 'e.g. 26', hint: 'Natural waistline' },
      { key: 'shoulder', label: 'Shoulder Width', placeholder: 'e.g. 11', hint: 'Across shoulder seam' },
      { key: 'sleeveLength', label: 'Sleeve Length', placeholder: 'e.g. 6 (or Sleeveless)', hint: 'Sleeve choice' },
    ],
  },
  {
    _id: 'scat-5',
    name: 'Lehenga Choli & Half Saree',
    slug: 'lehenga-choli-half-saree',
    description:
      'Bridal & festive circular flared lehenga skirts, padded choli blouses, and half-saree dhavani styling.',
    basePrice: 1200,
    estimatedTurnaroundDays: 5,
    iconName: 'Sparkle',
    isActive: true,
    fields: [
      { key: 'choliBust', label: 'Choli / Blouse Bust', placeholder: 'e.g. 36', hint: 'Around bust' },
      { key: 'choliLength', label: 'Choli Full Length', placeholder: 'e.g. 14.5', hint: 'Shoulder to midriff' },
      { key: 'lehengaLength', label: 'Lehenga Skirt Length', placeholder: 'e.g. 41', hint: 'Waist to floor with heels' },
      { key: 'waist', label: 'Skirt Waist / Navel', placeholder: 'e.g. 30', hint: 'Where lehenga is tied' },
      { key: 'hip', label: 'Hip Around', placeholder: 'e.g. 38', hint: 'Around fullest hip' },
      { key: 'sleeveLength', label: 'Choli Sleeve Length', placeholder: 'e.g. 10.5', hint: 'Sleeve length' },
      { key: 'canCanPreference', label: 'Can-Can Flare Volume', placeholder: 'Double Can-Can / Single / No Can-Can', hint: 'Bottom flare bounce' },
    ],
  },
  {
    _id: 'scat-6',
    name: 'Kurti & Salwar Stitching',
    slug: 'kurti-salwar-stitching',
    description:
      'Straight-cut & A-line kurtis, pant/palazzo sets, and churidar salwar suits with neat seam allowances.',
    basePrice: 550,
    estimatedTurnaroundDays: 3,
    iconName: 'Shirt',
    isActive: true,
    fields: [
      { key: 'bust', label: 'Kurti Bust Size', placeholder: 'e.g. 38', hint: 'Around bust' },
      { key: 'waist', label: 'Kurti Waist Size', placeholder: 'e.g. 34', hint: 'Natural waist' },
      { key: 'hip', label: 'Kurti Hip Size', placeholder: 'e.g. 42', hint: 'Side slit start area' },
      { key: 'kurtiLength', label: 'Kurti Full Length', placeholder: 'e.g. 42', hint: 'Shoulder to below knee' },
      { key: 'pantLength', label: 'Pant / Salwar Length', placeholder: 'e.g. 38', hint: 'Waist to ankle' },
      { key: 'pantWaist', label: 'Pant Waist / Hip', placeholder: 'e.g. 32-36 Elastic', hint: 'Comfortable waist fit' },
      { key: 'shoulder', label: 'Shoulder Width', placeholder: 'e.g. 14.5', hint: 'Across shoulders' },
      { key: 'sleeveLength', label: 'Sleeve Length', placeholder: 'e.g. 17', hint: '3/4th or full sleeve' },
    ],
  },
];

const INITIAL_MEASUREMENTS: StitchingMeasurement[] = [];

const INITIAL_DISPATCH_ORDERS: StitchingDispatchOrder[] = [];

interface StitchingState {
  categories: StitchingCategory[];
  measurements: StitchingMeasurement[];
  dispatchOrders: StitchingDispatchOrder[];
  isLoading: boolean;

  // Live Backend Sync Actions
  fetchCategories: () => Promise<void>;
  fetchMeasurements: () => Promise<void>;
  fetchDispatchOrders: () => Promise<void>;
  fetchAll: () => Promise<void>;

  // Category Actions
  addCategory: (category: Omit<StitchingCategory, '_id'>) => Promise<StitchingCategory>;
  updateCategory: (id: string, updates: Partial<StitchingCategory>) => Promise<void>;
  deleteCategory: (id: string) => Promise<void>;
  getCategoryBySlug: (slug: string) => StitchingCategory | undefined;

  // Measurement Actions
  addMeasurement: (
    measurement: Omit<StitchingMeasurement, '_id' | 'measurementCode' | 'createdAt'>
  ) => Promise<StitchingMeasurement>;
  updateMeasurement: (id: string, updates: Partial<StitchingMeasurement>) => Promise<void>;
  deleteMeasurement: (id: string) => Promise<void>;
  getMeasurementById: (idOrCode: string) => StitchingMeasurement | undefined;
  getMeasurementsByCustomer: (customerNameOrPhone: string) => StitchingMeasurement[];

  // Dispatch Order Actions
  addDispatchOrder: (
    order: Omit<StitchingDispatchOrder, '_id' | 'stitchingOrderNumber' | 'createdAt'>
  ) => Promise<StitchingDispatchOrder>;
  updateDispatchOrder: (id: string, updates: Partial<StitchingDispatchOrder>) => Promise<void>;
  deleteDispatchOrder: (id: string) => Promise<void>;
  updateDispatchStatus: (
    id: string,
    status: StitchingDispatchOrder['status'],
    trackingNumber?: string,
    courierPartner?: string
  ) => Promise<void>;

  // Reset / Reload
  resetToDefaults: () => void;
}

const STORAGE_KEY = 'nalmara_stitching_atelier_v2';

function loadStoredState() {
  if (typeof window === 'undefined') {
    return {
      categories: [] as StitchingCategory[],
      measurements: INITIAL_MEASUREMENTS,
      dispatchOrders: INITIAL_DISPATCH_ORDERS,
    };
  }

  try {
    localStorage.removeItem('nalmara_stitching_atelier_v1');
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const cleanCategories = Array.isArray(parsed.categories)
        ? parsed.categories.filter(
            (c: StitchingCategory) => !(c._id && /^scat-[1-9]$/.test(c._id))
          )
        : [];
      return {
        categories: cleanCategories,
        measurements: Array.isArray(parsed.measurements) ? parsed.measurements : [],
        dispatchOrders: Array.isArray(parsed.dispatchOrders) ? parsed.dispatchOrders : [],
      };
    }
  } catch (err) {
    console.warn('Failed to parse stitching store from localStorage:', err);
  }

  return {
    categories: [] as StitchingCategory[],
    measurements: INITIAL_MEASUREMENTS,
    dispatchOrders: INITIAL_DISPATCH_ORDERS,
  };
}

function persistState(state: {
  categories: StitchingCategory[];
  measurements: StitchingMeasurement[];
  dispatchOrders: StitchingDispatchOrder[];
}) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    console.error('Failed to persist stitching store to localStorage:', err);
  }
}

function getNextSequenceNumber(
  codes: Array<string | undefined>,
  prefix: string,
  base: number
): number {
  let maxSeq = base;
  const regex = new RegExp(`^${prefix}(\\d+)$`);
  for (const code of codes) {
    if (!code) continue;
    const match = code.match(regex);
    if (match) {
      const parsed = parseInt(match[1], 10);
      if (!Number.isNaN(parsed) && parsed > maxSeq) {
        maxSeq = parsed;
      }
    }
  }
  return maxSeq + 1;
}

function normalizeOrderFromServer(
  serverOrder: StitchingDispatchOrder,
  existing?: Partial<StitchingDispatchOrder>
): StitchingDispatchOrder {
  const rawPhone = typeof serverOrder.customerPhone === 'string' ? serverOrder.customerPhone.trim() : '';
  return {
    ...serverOrder,
    customerPhone: rawPhone === '-' ? '' : rawPhone,
    garments:
      serverOrder.garments && serverOrder.garments.length > 0
        ? serverOrder.garments
        : existing?.garments && existing.garments.length > 0
        ? existing.garments
        : serverOrder.garments,
    deliveryMode: serverOrder.deliveryMode || existing?.deliveryMode,
    splitFromOrderNumber: serverOrder.splitFromOrderNumber || existing?.splitFromOrderNumber,
    splitToOrderNumber: serverOrder.splitToOrderNumber || existing?.splitToOrderNumber,
    referenceImages:
      serverOrder.referenceImages && serverOrder.referenceImages.length > 0
        ? serverOrder.referenceImages
        : existing?.referenceImages && existing.referenceImages.length > 0
        ? existing.referenceImages
        : serverOrder.referenceImages,
    posInvoiceNumber: serverOrder.posInvoiceNumber || existing?.posInvoiceNumber,
    posInvoiceId: serverOrder.posInvoiceId || existing?.posInvoiceId,
    posBilledAt: serverOrder.posBilledAt || existing?.posBilledAt,
  };
}

export const useStitchingStore = create<StitchingState>((set, get) => {
  const initial = loadStoredState();

  return {
    categories: initial.categories,
    measurements: initial.measurements,
    dispatchOrders: initial.dispatchOrders,
    isLoading: false,

    // -------------------------------------------------------------
    // Live Backend Sync Actions
    // -------------------------------------------------------------
    fetchCategories: async () => {
      try {
        const res = await api.get('/stitching/categories');
        if (res.data?.success && Array.isArray(res.data.data)) {
          set((state) => {
            const categories = res.data.data;
            persistState({ ...state, categories });
            return { categories };
          });
        }
      } catch (err) {
        console.warn('Stitching categories API fetch fallback to local:', err);
      }
    },

    fetchMeasurements: async () => {
      set({ isLoading: true });
      try {
        const res = await api.get('/stitching/measurements');
        if (res.data?.success && Array.isArray(res.data.data)) {
          set((state) => {
            const measurements: StitchingMeasurement[] = res.data.data;
            persistState({ ...state, measurements });
            return { measurements, isLoading: false };
          });
          return;
        }
      } catch (err) {
        console.warn('Stitching measurements API fetch fallback to local:', err);
      } finally {
        set({ isLoading: false });
      }
    },

    fetchDispatchOrders: async () => {
      set({ isLoading: true });
      try {
        const res = await api.get('/stitching/dispatch-orders');
        if (res.data?.success && Array.isArray(res.data.data)) {
          const removedBilledIds: string[] = [];
          set((state) => {
            const serverRaw: StitchingDispatchOrder[] = res.data.data;
            const byId = new Map<string, StitchingDispatchOrder>();
            const byNumber = new Map<string, StitchingDispatchOrder>();
            for (const item of state.dispatchOrders) {
              if (item._id) byId.set(item._id, item);
              if (item.stitchingOrderNumber) byNumber.set(item.stitchingOrderNumber, item);
            }

            const normalizedServer = serverRaw.map((srv) =>
              normalizeOrderFromServer(
                srv,
                byId.get(srv._id) || byNumber.get(srv.stitchingOrderNumber)
              )
            );
            const serverNumbers = new Set(normalizedServer.map((o) => o.stitchingOrderNumber));
            const unsyncedLocal = state.dispatchOrders.filter(
              (o) => o._id.startsWith('stitch-') && !serverNumbers.has(o.stitchingOrderNumber)
            );

            const merged = [...unsyncedLocal, ...normalizedServer];
            for (const o of merged) {
              if (o.posInvoiceNumber && o._id && !o._id.startsWith('stitch-')) {
                removedBilledIds.push(o._id);
              }
            }

            const dispatchOrders = merged.filter((o) => !o.posInvoiceNumber);
            persistState({ ...state, dispatchOrders });
            return { dispatchOrders, isLoading: false };
          });

          if (removedBilledIds.length > 0) {
            Promise.allSettled(
              removedBilledIds.map((id) => api.delete(`/stitching/dispatch-orders/${id}`))
            ).catch(() => {});
          }
          return;
        }
      } catch (err) {
        console.warn('Stitching dispatch orders API fetch fallback to local:', err);
      } finally {
        set({ isLoading: false });
      }
    },

    fetchAll: async () => {
      await Promise.allSettled([
        get().fetchCategories(),
        get().fetchMeasurements(),
        get().fetchDispatchOrders(),
      ]);
    },

    // -------------------------------------------------------------
    // Category Actions
    // -------------------------------------------------------------
    addCategory: async (newCat) => {
      const id = `scat-${Date.now()}`;
      const created: StitchingCategory = {
        ...newCat,
        _id: id,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      set((state) => {
        const next = { ...state, categories: [created, ...state.categories] };
        persistState(next);
        return { categories: next.categories };
      });

      try {
        const res = await api.post('/stitching/categories', newCat);
        if (res.data?.success && res.data.data?._id) {
          const serverCreated = res.data.data;
          set((state) => {
            const updated = state.categories.map((c) => (c._id === id ? serverCreated : c));
            persistState({ ...state, categories: updated });
            return { categories: updated };
          });
        }
      } catch (err) {
        console.warn('Category created locally; server sync deferred:', err);
      }
      return created;
    },

    updateCategory: async (id, updates) => {
      set((state) => {
        const updated = state.categories.map((c) =>
          c._id === id ? { ...c, ...updates, updatedAt: new Date().toISOString() } : c
        );
        persistState({ ...state, categories: updated });
        return { categories: updated };
      });

      try {
        await api.put(`/stitching/categories/${id}`, updates);
      } catch (err) {
        console.warn('Category updated locally; server sync deferred:', err);
      }
    },

    deleteCategory: async (id) => {
      set((state) => {
        const filtered = state.categories.filter((c) => c._id !== id);
        persistState({ ...state, categories: filtered });
        return { categories: filtered };
      });

      try {
        await api.delete(`/stitching/categories/${id}`);
      } catch (err) {
        console.warn('Category deleted locally; server sync deferred:', err);
      }
    },

    getCategoryBySlug: (slug) => {
      return get().categories.find((c) => c.slug === slug);
    },

    // -------------------------------------------------------------
    // Measurement Actions
    // -------------------------------------------------------------
    addMeasurement: async (data) => {
      const nextNum = getNextSequenceNumber(
        get().measurements.map((m) => m.measurementCode),
        'MEAS-',
        1000
      );
      const code = `MEAS-${nextNum}`;
      const id = `meas-${Date.now()}`;

      const created: StitchingMeasurement = {
        ...data,
        _id: id,
        measurementCode: code,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      set((state) => {
        const next = { ...state, measurements: [created, ...state.measurements] };
        persistState(next);
        return { measurements: next.measurements };
      });

      try {
        const res = await api.post('/stitching/measurements', data);
        if (res.data?.success && res.data.data?._id) {
          const serverCreated = res.data.data;
          set((state) => {
            const updated = state.measurements.map((m) => (m._id === id ? serverCreated : m));
            persistState({ ...state, measurements: updated });
            return { measurements: updated };
          });
        }
      } catch (err) {
        console.warn('Measurement recorded locally; server sync deferred:', err);
      }

      return created;
    },

    updateMeasurement: async (id, updates) => {
      set((state) => {
        const updated = state.measurements.map((m) =>
          m._id === id || m.measurementCode === id
            ? { ...m, ...updates, updatedAt: new Date().toISOString() }
            : m
        );
        persistState({ ...state, measurements: updated });
        return { measurements: updated };
      });

      try {
        await api.put(`/stitching/measurements/${id}`, updates);
      } catch (err) {
        console.warn('Measurement updated locally; server sync deferred:', err);
      }
    },

    deleteMeasurement: async (id) => {
      set((state) => {
        const filtered = state.measurements.filter(
          (m) => m._id !== id && m.measurementCode !== id
        );
        persistState({ ...state, measurements: filtered });
        return { measurements: filtered };
      });

      try {
        await api.delete(`/stitching/measurements/${id}`);
      } catch (err) {
        console.warn('Measurement deleted locally; server sync deferred:', err);
      }
    },

    getMeasurementById: (idOrCode) => {
      if (!idOrCode) return undefined;
      const clean = idOrCode.trim().toLowerCase();
      return get().measurements.find(
        (m) =>
          m._id.toLowerCase() === clean ||
          m.measurementCode.toLowerCase() === clean
      );
    },

    getMeasurementsByCustomer: (query) => {
      if (!query) return [];
      const clean = query.trim().toLowerCase();
      return get().measurements.filter(
        (m) =>
          m.customerName.toLowerCase().includes(clean) ||
          m.customerPhone.replace(/[^0-9]/g, '').includes(clean.replace(/[^0-9]/g, ''))
      );
    },

    // -------------------------------------------------------------
    // Dispatch Order Actions
    // -------------------------------------------------------------
    addDispatchOrder: async (data) => {
      const nextNum = getNextSequenceNumber(
        get().dispatchOrders.map((o) => o.stitchingOrderNumber),
        'STITCH-',
        2000
      );
      const number = `STITCH-${nextNum}`;
      const id = `stitch-${Date.now()}`;

      const created: StitchingDispatchOrder = {
        ...data,
        _id: id,
        stitchingOrderNumber: number,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };

      set((state) => {
        const next = { ...state, dispatchOrders: [created, ...state.dispatchOrders] };
        persistState(next);
        return { dispatchOrders: next.dispatchOrders };
      });

      let finalOrder = created;
      try {
        let res;
        try {
          res = await api.post('/stitching/dispatch-orders', data);
        } catch (err: any) {
          if (err?.response?.status === 400 && !data.customerPhone?.trim()) {
            res = await api.post('/stitching/dispatch-orders', {
              ...data,
              customerPhone: '-',
            });
          } else {
            throw err;
          }
        }
        if (res?.data?.success && res.data.data?._id) {
          const serverCreated = normalizeOrderFromServer(res.data.data, data);
          finalOrder = serverCreated;
          set((state) => {
            const updated = state.dispatchOrders.map((o) => (o._id === id ? serverCreated : o));
            persistState({ ...state, dispatchOrders: updated });
            return { dispatchOrders: updated };
          });
        }
      } catch (err) {
        console.warn('Order recorded locally; server sync deferred:', err);
      }

      return finalOrder;
    },

    updateDispatchOrder: async (id, updates) => {
      set((state) => {
        const updated = state.dispatchOrders.map((o) =>
          o._id === id || o.stitchingOrderNumber === id
            ? { ...o, ...updates, updatedAt: new Date().toISOString() }
            : o
        );
        persistState({ ...state, dispatchOrders: updated });
        return { dispatchOrders: updated };
      });

      if (id.startsWith('stitch-')) return;

      const payload =
        updates.customerPhone === ''
          ? { ...updates, customerPhone: '-' }
          : updates;

      try {
        await api.put(`/stitching/dispatch-orders/${id}`, payload);
      } catch (err) {
        console.warn('Order updated locally; server sync deferred:', err);
      }
    },

    deleteDispatchOrder: async (id) => {
      set((state) => {
        const filtered = state.dispatchOrders.filter(
          (o) => o._id !== id && o.stitchingOrderNumber !== id
        );
        persistState({ ...state, dispatchOrders: filtered });
        return { dispatchOrders: filtered };
      });

      if (id.startsWith('stitch-')) return;

      try {
        await api.delete(`/stitching/dispatch-orders/${id}`);
      } catch (err) {
        console.warn('Order deleted locally; server sync deferred:', err);
      }
    },

    updateDispatchStatus: async (id, status, trackingNumber, courierPartner) => {
      set((state) => {
        const updated = state.dispatchOrders.map((o) => {
          if (o._id === id || o.stitchingOrderNumber === id) {
            return {
              ...o,
              status,
              ...(trackingNumber !== undefined ? { trackingNumber } : {}),
              ...(courierPartner !== undefined ? { courierPartner } : {}),
              ...(status === 'Dispatched' && !o.actualDispatchDate
                ? { actualDispatchDate: new Date().toISOString().split('T')[0] }
                : {}),
              updatedAt: new Date().toISOString(),
            };
          }
          return o;
        });
        persistState({ ...state, dispatchOrders: updated });
        return { dispatchOrders: updated };
      });

      if (id.startsWith('stitch-')) return;

      try {
        await api.put(`/stitching/dispatch-orders/${id}`, {
          status,
          ...(trackingNumber !== undefined ? { trackingNumber } : {}),
          ...(courierPartner !== undefined ? { courierPartner } : {}),
        });
      } catch (err) {
        console.warn('Order status updated locally; server sync deferred:', err);
      }
    },

    resetToDefaults: () => {
      const resetState = {
        categories: INITIAL_CATEGORIES,
        measurements: INITIAL_MEASUREMENTS,
        dispatchOrders: INITIAL_DISPATCH_ORDERS,
      };
      persistState(resetState);
      set(resetState);
    },
  };
});

