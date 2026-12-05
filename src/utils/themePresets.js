const THEME_STORAGE_KEY = 'country_wings_theme_v1';

export const COLOR_THEMES = {
  cw_rojo: {
    id: 'cw_rojo',
    name: 'Rojo Country Wings',
    swatch: ['#B01018', '#FFFFFF'],
    pageBg: 'bg-[#F7F3EF]',
    headerBg: 'bg-[#B01018] border-b border-red-900/60',
    brandTitle: 'text-white',
    brandSub: 'text-red-100/90',
    activeTab: 'bg-white text-red-700 shadow-sm font-extrabold',
    primaryBtn: 'bg-red-600 hover:bg-red-500 text-white',
    tableDescHeader: 'bg-[#8E0D15] text-white border-red-900',
    tableDayHeader: 'bg-red-100 hover:bg-red-200 text-stone-950',
    tableDayActive: 'bg-red-600 text-white ring-2 ring-inset ring-red-900',
    catBanner: 'bg-[#B9101C] hover:bg-[#A50D1B] text-white border-y border-red-900',
    catBadge: 'bg-white/20 text-white',
    catCountText: 'text-red-50',
    mobileCatBanner: 'bg-[#B9101C] text-white border border-red-800',
  },
  torazo_gold: {
    id: 'torazo_gold',
    name: 'Negro y Dorado (El Torazo)',
    swatch: ['#0A0A0B', '#F59E0B'],
    pageBg: 'bg-[#F3EFE6]',
    headerBg: 'bg-[#0A0A0C] border-b border-amber-500/40',
    brandTitle: 'text-amber-400',
    brandSub: 'text-amber-200/90',
    activeTab: 'bg-gradient-to-r from-amber-500 to-yellow-400 text-stone-950 shadow-sm font-extrabold',
    primaryBtn: 'bg-amber-500 hover:bg-amber-400 text-stone-950',
    tableDescHeader: 'bg-[#141417] text-amber-300 border-stone-700',
    tableDayHeader: 'bg-[#D4AF37]/35 hover:bg-[#D4AF37]/50 text-stone-950',
    tableDayActive: 'bg-amber-500 text-stone-950 ring-2 ring-inset ring-stone-950',
    catBanner: 'bg-[#141417] hover:bg-[#1F1F23] text-amber-400 border-y border-amber-500/50',
    catBadge: 'bg-amber-500/20 text-amber-300',
    catCountText: 'text-amber-200/90',
    mobileCatBanner: 'bg-[#141417] text-amber-400 border border-amber-500/50',
  },
  ranchero_brasa: {
    id: 'ranchero_brasa',
    name: 'Negro y Rojo Brasa',
    swatch: ['#180D0D', '#DC2626'],
    pageBg: 'bg-[#F6F1EE]',
    headerBg: 'bg-[#160B0B] border-b border-red-600/40',
    brandTitle: 'text-amber-400',
    brandSub: 'text-red-200/90',
    activeTab: 'bg-red-600 text-white shadow-sm font-extrabold',
    primaryBtn: 'bg-red-600 hover:bg-red-500 text-white',
    tableDescHeader: 'bg-[#231212] text-amber-300 border-stone-700',
    tableDayHeader: 'bg-red-100 hover:bg-red-200 text-stone-950',
    tableDayActive: 'bg-red-600 text-white ring-2 ring-inset ring-amber-400',
    catBanner: 'bg-[#7F1D1D] hover:bg-[#991B1B] text-amber-200 border-y border-red-950',
    catBadge: 'bg-black/30 text-amber-300',
    catCountText: 'text-red-100',
    mobileCatBanner: 'bg-[#7F1D1D] text-amber-200 border border-red-900',
  },
  esmeralda_chef: {
    id: 'esmeralda_chef',
    name: 'Carbón y Esmeralda',
    swatch: ['#0F172A', '#10B981'],
    pageBg: 'bg-[#F1F5F4]',
    headerBg: 'bg-[#0F172A] border-b border-emerald-500/35',
    brandTitle: 'text-emerald-300',
    brandSub: 'text-slate-300',
    activeTab: 'bg-emerald-500 text-slate-950 shadow-sm font-extrabold',
    primaryBtn: 'bg-emerald-500 hover:bg-emerald-400 text-slate-950',
    tableDescHeader: 'bg-slate-900 text-emerald-300 border-slate-700',
    tableDayHeader: 'bg-emerald-100 hover:bg-emerald-200 text-slate-900',
    tableDayActive: 'bg-emerald-500 text-slate-950 ring-2 ring-inset ring-slate-900',
    catBanner: 'bg-slate-800 hover:bg-slate-700 text-emerald-300 border-y border-slate-950',
    catBadge: 'bg-emerald-500/20 text-emerald-200',
    catCountText: 'text-slate-200',
    mobileCatBanner: 'bg-slate-800 text-emerald-300 border border-emerald-500/40',
  },
  excel_clasico: {
    id: 'excel_clasico',
    name: 'Verde Clásico (Hoja Excel)',
    swatch: ['#1E291B', '#A9D08E'],
    pageBg: 'bg-[#FAF7F2]',
    headerBg: 'bg-[#192418] border-b border-emerald-700/40',
    brandTitle: 'text-amber-300',
    brandSub: 'text-emerald-200/90',
    activeTab: 'bg-amber-500 text-stone-950 shadow-sm font-extrabold',
    primaryBtn: 'bg-amber-500 hover:bg-amber-400 text-stone-950',
    tableDescHeader: 'bg-[#E2EFDA] text-stone-950 border-stone-400',
    tableDayHeader: 'bg-[#A9D08E] hover:bg-[#98C679] text-stone-950',
    tableDayActive: 'bg-[#7FB858] text-stone-950 ring-2 ring-inset ring-stone-900',
    catBanner: 'bg-[#C6E0B4] hover:bg-[#B4D49E] text-stone-950 border-y border-stone-700',
    catBadge: 'bg-stone-950/10 text-stone-900',
    catCountText: 'text-stone-900/80',
    mobileCatBanner: 'bg-[#C6E0B4] text-stone-950 border border-emerald-400',
  },
};

export function loadColorThemeId() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved && COLOR_THEMES[saved]) return saved;
  } catch {
    // ignore
  }
  return 'cw_rojo';
}

export function saveColorThemeId(themeId) {
  const valid = COLOR_THEMES[themeId] ? themeId : 'cw_rojo';
  try {
    localStorage.setItem(THEME_STORAGE_KEY, valid);
  } catch {
    // ignore
  }
  return valid;
}
