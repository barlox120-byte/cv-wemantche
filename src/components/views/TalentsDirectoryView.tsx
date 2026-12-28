import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  Briefcase,
  CheckCircle2,
  Clock,
  ExternalLink,
  GraduationCap,
  Languages,
  Loader2,
  Mail,
  MapPin,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useWemantche } from '../../context/WemantcheContext';
import type {
  PublicTalentProfile,
  TalentAvailabilityStatus,
  TalentDirectoryFacets,
  TalentDirectoryResponse,
  TalentWorkMode,
} from '../../types/wemantche';
import { apiUrl, parseApiJson } from '../../utils/api';
import { isTechnicalApiError } from '../../utils/networkStatus';
import {
  TALENT_AVAILABILITY_OPTIONS,
  TALENT_SECTORS,
  TALENT_WORK_MODE_OPTIONS,
  formatExperienceYears,
  getAvailabilityLabel,
  getAvailabilityShortLabel,
  getInitials,
  getWorkModeLabel,
} from '../../utils/talentDirectory';
import { OnlineCvContactForm } from '../portfolio/OnlineCvContactForm';

const SHORTLIST_STORAGE_KEY = 'wmcv.talents.shortlist.v1';
const PAGE_SIZE = 12;

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/40 focus-visible:ring-offset-1';

type SortOption = 'recent' | 'experience' | 'views';

function loadShortlist(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(SHORTLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
      : [];
  } catch {
    return [];
  }
}

function saveShortlist(slugs: string[]) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(slugs));
  } catch {
    // ignore storage errors
  }
}

function TalentAvatar({
  fullName,
  photoDataUrl,
  size = 'md',
}: {
  fullName: string;
  photoDataUrl?: string;
  size?: 'md' | 'lg';
}) {
  const [imgFailed, setImgFailed] = useState(false);
  useEffect(() => {
    setImgFailed(false);
  }, [photoDataUrl]);
  const sizeClass = size === 'lg' ? 'w-16 h-16 text-lg rounded-2xl' : 'w-12 h-12 text-sm rounded-xl';

  if (photoDataUrl && !imgFailed) {
    return (
      <img
        src={photoDataUrl}
        alt={fullName}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${sizeClass} object-cover shrink-0 border border-[#E1EAF8] bg-[#F4F8FF]`}
      />
    );
  }

  return (
    <div
      aria-hidden="true"
      className={`${sizeClass} shrink-0 bg-[#E7F0FF] text-[#0B56A4] font-display font-bold flex items-center justify-center border border-[#D4E3FA]`}
    >
      {getInitials(fullName)}
    </div>
  );
}

function TalentCardSkeleton() {
  return (
    <div className="bg-white border border-[#E1EAF8] rounded-2xl p-5 flex flex-col gap-4 animate-pulse">
      <div className="flex items-start gap-3.5">
        <div className="w-12 h-12 rounded-xl bg-[#E7F0FF] shrink-0" />
        <div className="flex-1 space-y-2 pt-0.5">
          <div className="h-4 w-2/3 bg-[#E7F0FF] rounded" />
          <div className="h-3.5 w-4/5 bg-[#F1F5F9] rounded" />
        </div>
      </div>
      <div className="h-3 w-3/4 bg-[#F1F5F9] rounded" />
      <div className="space-y-1.5">
        <div className="h-3 w-full bg-[#F1F5F9] rounded" />
        <div className="h-3 w-5/6 bg-[#F1F5F9] rounded" />
      </div>
      <div className="h-3 w-2/3 bg-[#F1F5F9] rounded" />
      <div className="pt-3 border-t border-[#E1EAF8] flex items-center gap-2 mt-auto">
        <div className="h-9 flex-1 bg-[#E7F0FF] rounded-lg" />
        <div className="h-9 w-24 bg-[#F1F5F9] rounded-lg" />
      </div>
    </div>
  );
}

export function TalentsDirectoryView() {
  const { user, openDashboardTab, notify } = useWemantche();

  // Filters
  const [searchInput, setSearchInput] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [locationInput, setLocationInput] = useState('');
  const [debouncedLocation, setDebouncedLocation] = useState('');
  const [sector, setSector] = useState('all');
  const [availability, setAvailability] = useState<'all' | TalentAvailabilityStatus>('all');
  const [workMode, setWorkMode] = useState<'all' | TalentWorkMode>('all');
  const [minExp, setMinExp] = useState<number>(0);
  const [skillFilter, setSkillFilter] = useState('');
  const [sort, setSort] = useState<SortOption>('recent');
  const [onlyShortlist, setOnlyShortlist] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(false);

  // Data state
  const [items, setItems] = useState<PublicTalentProfile[]>([]);
  const [total, setTotal] = useState(0);
  const [facets, setFacets] = useState<TalentDirectoryFacets>({
    sectors: [],
    locations: [],
    topSkills: [],
    totalDirectoryProfiles: 0,
    immediateCount: 0,
  });
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Recruiter local shortlist
  const [shortlist, setShortlist] = useState<string[]>(() => loadShortlist());

  // Modals
  const [previewProfile, setPreviewProfile] = useState<PublicTalentProfile | null>(null);
  const [contactProfile, setContactProfile] = useState<PublicTalentProfile | null>(null);

  const reqSeqRef = useRef(0);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedQuery(searchInput.trim()), 260);
    return () => window.clearTimeout(id);
  }, [searchInput]);

  useEffect(() => {
    const id = window.setTimeout(() => setDebouncedLocation(locationInput.trim()), 260);
    return () => window.clearTimeout(id);
  }, [locationInput]);

  const buildQueryString = useCallback(
    (offset: number, limit: number) => {
      const params = new URLSearchParams();
      if (debouncedQuery) params.set('q', debouncedQuery);
      if (debouncedLocation) params.set('location', debouncedLocation);
      if (skillFilter) params.set('skill', skillFilter);
      if (sector !== 'all') params.set('sector', sector);
      if (availability !== 'all') params.set('availability', availability);
      if (workMode !== 'all') params.set('workMode', workMode);
      if (minExp > 0) params.set('minExp', String(minExp));
      params.set('sort', sort);
      params.set('limit', String(limit));
      params.set('offset', String(offset));
      return params.toString();
    },
    [debouncedQuery, debouncedLocation, skillFilter, sector, availability, workMode, minExp, sort]
  );

  const fetchTalents = useCallback(
    async (opts: { append?: boolean } = {}) => {
      const seq = ++reqSeqRef.current;
      const append = Boolean(opts.append);
      const offset = append ? items.length : 0;
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
        setError(null);
      }

      try {
        const res = await fetch(apiUrl(`/api/public/talents?${buildQueryString(offset, PAGE_SIZE)}`));
        const data = await parseApiJson<TalentDirectoryResponse>(
          res,
          'Impossible de charger l’annuaire des talents.',
          {
            silentFallback: {
              items: append ? [] : [],
              total: append ? items.length : 0,
              limit: PAGE_SIZE,
              offset,
              facets: {
                sectors: [],
                locations: [],
                topSkills: [],
                totalDirectoryProfiles: 0,
                immediateCount: 0,
              },
            },
          }
        );
        if (seq !== reqSeqRef.current) return;
        setItems((prev) => (append ? [...prev, ...data.items] : data.items));
        setTotal(data.total);
        setFacets(data.facets);
        setError(null);
      } catch (err: unknown) {
        if (seq !== reqSeqRef.current) return;
        if (isTechnicalApiError(err)) {
          setError(null);
        } else {
          setError(
            err instanceof Error
              ? err.message
              : 'Erreur lors du chargement des profils.'
          );
        }
      } finally {
        if (seq === reqSeqRef.current) {
          setLoading(false);
          setLoadingMore(false);
        }
      }
    },
    [buildQueryString, items.length]
  );

  // Trigger fresh search whenever filters change
  useEffect(() => {
    void fetchTalents({ append: false });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedQuery, debouncedLocation, skillFilter, sector, availability, workMode, minExp, sort]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (contactProfile) setContactProfile(null);
        else if (previewProfile) setPreviewProfile(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [contactProfile, previewProfile]);

  const toggleShortlist = (slug: string) => {
    setShortlist((prev) => {
      const exists = prev.includes(slug);
      const next = exists ? prev.filter((s) => s !== slug) : [slug, ...prev];
      saveShortlist(next);
      notify(
        exists ? 'Profil retiré de votre sélection.' : 'Profil ajouté à votre sélection.',
        'info'
      );
      return next;
    });
  };

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedQuery('');
    setLocationInput('');
    setDebouncedLocation('');
    setSkillFilter('');
    setSector('all');
    setAvailability('all');
    setWorkMode('all');
    setMinExp(0);
    setSort('recent');
    setOnlyShortlist(false);
  };

  const hasActiveFilters = Boolean(
    debouncedQuery ||
      debouncedLocation ||
      skillFilter ||
      sector !== 'all' ||
      availability !== 'all' ||
      workMode !== 'all' ||
      minExp > 0 ||
      onlyShortlist
  );

  const visibleItems = useMemo(() => {
    if (!onlyShortlist) return items;
    const set = new Set(shortlist);
    return items.filter((item) => set.has(item.slug));
  }, [items, onlyShortlist, shortlist]);

  const sectorOptions = useMemo(() => {
    const counts = new Map(facets.sectors.map((s) => [s.value, s.count]));
    const all = Array.from(
      new Set([...TALENT_SECTORS, ...facets.sectors.map((s) => s.value)])
    );
    return all.map((name) => ({ name, count: counts.get(name) || 0 }));
  }, [facets.sectors]);

  const handleOpenCandidateOptIn = () => {
    openDashboardTab('online-cv');
  };

  const canLoadMore = !onlyShortlist && items.length < total;

  return (
    <div className="max-w-[1260px] mx-auto px-4 sm:px-6 pb-20 space-y-8">
      {/* Page Header */}
      <section className="pt-2 flex flex-col lg:flex-row lg:items-end justify-between gap-6 border-b border-[#E1EAF8] pb-7">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-semibold text-[#0B56A4]">
            Espace entreprises &amp; recruteurs
          </p>
          <h1
            className="font-display text-3xl sm:text-[40px] font-bold text-[#050A38] tracking-[-0.025em] leading-[1.12]"
            style={{ textWrap: 'balance' }}
          >
            Trouvez des talents prêts à rejoindre vos équipes
          </h1>
          <p className="text-[15px] text-[#475569] leading-relaxed max-w-xl">
            Parcourez les profils publiés volontairement par des candidats vérifiés, filtrez par
            compétence, ville ou disponibilité, et contactez-les directement depuis la plateforme.
          </p>
          {!error && (
            <div className="pt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#64748B] font-mono tabular-nums">
              <span>{facets.totalDirectoryProfiles} profil{facets.totalDirectoryProfiles > 1 ? 's' : ''} visible{facets.totalDirectoryProfiles > 1 ? 's' : ''}</span>
              <span aria-hidden="true">·</span>
              <span>{facets.immediateCount} disponible{facets.immediateCount > 1 ? 's' : ''} immédiatement</span>
              {shortlist.length > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{shortlist.length} dans votre sélection</span>
                </>
              )}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleOpenCandidateOptIn}
            className={`h-11 px-5 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] text-white text-[13.5px] font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <UserPlus size={15} />
            <span>{user ? 'Rendre mon CV visible' : 'Apparaître dans l’annuaire'}</span>
          </button>
        </div>
      </section>

      {/* Search & Filter Toolbar */}
      <section
        aria-label="Filtres de recherche de talents"
        className="bg-white border border-[#E1EAF8] rounded-2xl p-4 sm:p-5 space-y-4"
      >
        {/* Row 1: Primary Inputs */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="relative md:col-span-5">
            <Search
              size={16}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
            />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Poste, compétence, diplôme ou nom…"
              aria-label="Rechercher un talent par poste, compétence ou nom"
              className={`w-full h-11 pl-10 pr-3.5 rounded-xl border border-[#DCE7F0] bg-[#F8FAFF] focus:bg-white focus:border-[#0B56A4] text-sm text-[#050A38] placeholder:text-[#64748B] transition-colors ${FOCUS_RING}`}
            />
          </div>

          <div className="relative md:col-span-3">
            <MapPin
              size={15}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
            />
            <input
              type="search"
              list="wm-talent-locations"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              placeholder="Ville ou pays…"
              aria-label="Filtrer par ville ou pays"
              className={`w-full h-11 pl-9 pr-3.5 rounded-xl border border-[#DCE7F0] bg-[#F8FAFF] focus:bg-white focus:border-[#0B56A4] text-sm text-[#050A38] placeholder:text-[#64748B] transition-colors ${FOCUS_RING}`}
            />
            <datalist id="wm-talent-locations">
              {facets.locations.map((loc) => (
                <option key={loc.value} value={loc.value} />
              ))}
            </datalist>
          </div>

          <div className="md:col-span-2">
            <select
              value={sector}
              onChange={(e) => setSector(e.target.value)}
              aria-label="Filtrer par secteur d’activité"
              className={`w-full h-11 px-3 rounded-xl border border-[#DCE7F0] bg-[#F8FAFF] focus:bg-white focus:border-[#0B56A4] text-sm text-[#050A38] cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <option value="all">Tous secteurs</option>
              {sectorOptions.map((s) => (
                <option key={s.name} value={s.name}>
                  {s.count > 0 ? `${s.name} (${s.count})` : s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowAdvanced((v) => !v)}
              aria-expanded={showAdvanced}
              className={`flex-1 h-11 px-3.5 rounded-xl border text-[13px] font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                showAdvanced
                  ? 'bg-[#E7F0FF] border-[#0B56A4]/35 text-[#0B56A4]'
                  : 'bg-white border-[#DCE7F0] text-[#050A38] hover:bg-[#F4F8FF]'
              }`}
            >
              <SlidersHorizontal size={14} />
              <span>Filtres</span>
            </button>
          </div>
        </div>

        {/* Row 2: Interactive Availability Segmented Control + Sort + Shortlist */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div
            role="group"
            aria-label="Filtrer par disponibilité"
            className="flex items-center gap-1 p-1 bg-[#F4F8FF] border border-[#E1EAF8] rounded-xl overflow-x-auto max-w-full"
          >
            <button
              type="button"
              onClick={() => setAvailability('all')}
              className={`px-3 h-8 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING} ${
                availability === 'all'
                  ? 'bg-white text-[#050A38] shadow-2xs'
                  : 'text-[#64748B] hover:text-[#050A38]'
              }`}
            >
              Tous
            </button>
            {TALENT_AVAILABILITY_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setAvailability(opt.value)}
                className={`px-3 h-8 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${FOCUS_RING} ${
                  availability === opt.value
                    ? 'bg-white text-[#0B56A4] shadow-2xs'
                    : 'text-[#64748B] hover:text-[#050A38]'
                }`}
              >
                {opt.shortLabel}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setOnlyShortlist((v) => !v)}
              className={`h-9 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING} ${
                onlyShortlist
                  ? 'bg-[#0B56A4] border-[#0B56A4] text-white'
                  : 'bg-white border-[#DCE7F0] text-[#475569] hover:text-[#050A38] hover:bg-[#F4F8FF]'
              }`}
            >
              <Bookmark size={13} fill={onlyShortlist ? 'currentColor' : 'none'} />
              <span className="tabular-nums">Ma sélection ({shortlist.length})</span>
            </button>

            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as SortOption)}
              aria-label="Trier les profils"
              className={`h-9 px-3 rounded-xl border border-[#DCE7F0] bg-white text-xs font-semibold text-[#050A38] cursor-pointer ${FOCUS_RING}`}
            >
              <option value="recent">Plus récents</option>
              <option value="experience">Plus d’expérience</option>
              <option value="views">Plus consultés</option>
            </select>
          </div>
        </div>

        {/* Row 3: Expandable Advanced Filters */}
        <AnimatePresence initial={false}>
          {showAdvanced && (
            <motion.div
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
              className="pt-4 border-t border-[#E1EAF8] grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-[#475569]">
                  Mode de travail souhaité
                </span>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setWorkMode('all')}
                    className={`h-8 px-3 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${FOCUS_RING} ${
                      workMode === 'all'
                        ? 'bg-[#E7F0FF] border-[#0B56A4]/40 text-[#0B56A4] font-semibold'
                        : 'bg-white border-[#DCE7F0] text-[#475569] hover:bg-[#F4F8FF]'
                    }`}
                  >
                    Tous
                  </button>
                  {TALENT_WORK_MODE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setWorkMode(opt.value)}
                      className={`h-8 px-3 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${FOCUS_RING} ${
                        workMode === opt.value
                          ? 'bg-[#E7F0FF] border-[#0B56A4]/40 text-[#0B56A4] font-semibold'
                          : 'bg-white border-[#DCE7F0] text-[#475569] hover:bg-[#F4F8FF]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="talent-min-exp" className="block text-xs font-semibold text-[#475569]">
                  Expérience minimale
                </label>
                <select
                  id="talent-min-exp"
                  value={minExp}
                  onChange={(e) => setMinExp(Number(e.target.value))}
                  className={`w-full h-9 px-3 rounded-lg border border-[#DCE7F0] bg-[#F8FAFF] text-xs font-medium text-[#050A38] cursor-pointer ${FOCUS_RING}`}
                >
                  <option value={0}>Tous niveaux</option>
                  <option value={1}>1 an minimum</option>
                  <option value={3}>3 ans minimum</option>
                  <option value={5}>5 ans minimum</option>
                  <option value={8}>8 ans minimum</option>
                  <option value={10}>10 ans minimum</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="talent-skill-input" className="block text-xs font-semibold text-[#475569]">
                  Compétence précise
                </label>
                <input
                  id="talent-skill-input"
                  type="text"
                  value={skillFilter}
                  onChange={(e) => setSkillFilter(e.target.value)}
                  placeholder="Ex. React, Excel, Comptabilité…"
                  className={`w-full h-9 px-3 rounded-lg border border-[#DCE7F0] bg-[#F8FAFF] focus:bg-white text-xs text-[#050A38] placeholder:text-[#64748B] ${FOCUS_RING}`}
                />
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Active Top Skill Shortcuts from Live Data */}
        {(facets.topSkills.length > 0 || hasActiveFilters) && (
          <div className="pt-2 border-t border-[#F1F5F9] flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[#64748B]">
              {facets.topSkills.length > 0 && (
                <>
                  <span className="font-medium text-[#475569]">Compétences populaires :</span>
                  {facets.topSkills.slice(0, 8).map((sk) => {
                    const active = skillFilter.toLowerCase() === sk.value.toLowerCase();
                    return (
                      <button
                        key={sk.value}
                        type="button"
                        onClick={() => setSkillFilter(active ? '' : sk.value)}
                        className={`cursor-pointer transition-colors hover:text-[#0B56A4] ${
                          active ? 'font-semibold text-[#0B56A4] underline underline-offset-4' : ''
                        }`}
                      >
                        {sk.value}
                      </button>
                    );
                  })}
                </>
              )}
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B56A4] hover:underline whitespace-nowrap cursor-pointer ${FOCUS_RING}`}
              >
                <RotateCcw size={12} />
                <span>Réinitialiser les filtres</span>
              </button>
            )}
          </div>
        )}
      </section>

      {/* Results Header */}
      {!loading && !error && visibleItems.length > 0 && (
        <div className="flex items-center justify-between gap-3 px-0.5">
          <p className="text-sm text-[#475569] tabular-nums">
            <span className="font-semibold text-[#050A38]">
              {onlyShortlist ? visibleItems.length : total}
            </span>{' '}
            profil{(onlyShortlist ? visibleItems.length : total) > 1 ? 's' : ''} trouvé
            {(onlyShortlist ? visibleItems.length : total) > 1 ? 's' : ''}
            {onlyShortlist ? ' dans votre sélection' : ''}
          </p>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-white border border-red-200 rounded-2xl p-8 text-center space-y-3">
          <p className="text-sm font-semibold text-red-800">{error}</p>
          <button
            type="button"
            onClick={() => void fetchTalents({ append: false })}
            className={`h-10 px-4 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
          >
            <RefreshCw size={14} />
            <span>Réessayer</span>
          </button>
        </div>
      )}

      {/* Loading Skeleton Grid */}
      {loading && !error && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {Array.from({ length: 6 }).map((_, idx) => (
            <TalentCardSkeleton key={idx} />
          ))}
        </div>
      )}

      {/* Empty States */}
      {!loading && !error && visibleItems.length === 0 && (
        <div className="bg-white border border-[#E1EAF8] rounded-2xl px-6 py-14 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#E7F0FF] text-[#0B56A4] flex items-center justify-center mx-auto">
            {onlyShortlist ? <Bookmark size={22} /> : <Users size={22} />}
          </div>
          <div className="space-y-1.5 max-w-md mx-auto">
            <h2 className="font-display text-lg font-bold text-[#050A38]">
              {onlyShortlist
                ? 'Votre sélection est vide'
                : facets.totalDirectoryProfiles === 0
                  ? 'Aucun candidat référencé pour le moment'
                  : 'Aucun profil ne correspond à vos critères'}
            </h2>
            <p className="text-sm text-[#64748B] leading-relaxed">
              {onlyShortlist
                ? 'Enregistrez les profils intéressants avec l’icône de signet pour les retrouver ici.'
                : facets.totalDirectoryProfiles === 0
                  ? 'Seuls les candidats ayant explicitement activé leur visibilité dans « CV en ligne » apparaissent ici.'
                  : 'Essayez d’élargir votre recherche ou de réinitialiser les filtres actifs.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className={`h-10 px-4 rounded-xl border border-[#DCE7F0] bg-white hover:bg-[#F4F8FF] text-[#050A38] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
              >
                <RotateCcw size={13} />
                <span>Réinitialiser les filtres</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleOpenCandidateOptIn}
              className={`h-10 px-4 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <UserPlus size={14} />
              <span>Publier mon profil</span>
            </button>
          </div>
        </div>
      )}

      {/* Results Grid */}
      {!loading && !error && visibleItems.length > 0 && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            {visibleItems.map((profile) => {
              const isSaved = shortlist.includes(profile.slug);
              const metaParts: string[] = [];
              if (profile.location) metaParts.push(profile.location);
              if (profile.experienceYears !== null) {
                metaParts.push(formatExperienceYears(profile.experienceYears));
              }
              if (profile.targetSector) metaParts.push(profile.targetSector);

              const profileUrl = `/?cv=${encodeURIComponent(profile.slug)}&src=directory`;

              return (
                <article
                  key={profile.slug}
                  className="bg-white border border-[#E1EAF8] hover:border-[#0B56A4]/50 hover:shadow-sm rounded-2xl p-5 flex flex-col gap-3.5 transition-all"
                >
                  {/* Header: Clickable Avatar + Name/Title -> direct Online CV link + Bookmark */}
                  <div className="flex items-start gap-3.5">
                    <a
                      href={profileUrl}
                      className={`flex items-start gap-3.5 min-w-0 flex-1 group rounded-xl ${FOCUS_RING}`}
                    >
                      <TalentAvatar
                        fullName={profile.fullName}
                        photoDataUrl={profile.photoDataUrl}
                      />
                      <div className="min-w-0 flex-1">
                        <h2 className="font-display text-[15.5px] font-bold text-[#050A38] group-hover:text-[#0B56A4] truncate transition-colors">
                          {profile.fullName}
                        </h2>
                        <p className="text-[13px] font-medium text-[#475569] line-clamp-1 mt-0.5">
                          {profile.title}
                        </p>
                      </div>
                    </a>
                    <button
                      type="button"
                      onClick={() => toggleShortlist(profile.slug)}
                      aria-label={
                        isSaved
                          ? `Retirer ${profile.fullName} de la sélection`
                          : `Ajouter ${profile.fullName} à la sélection`
                      }
                      aria-pressed={isSaved}
                      className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors ${FOCUS_RING} ${
                        isSaved
                          ? 'text-[#0B56A4] bg-[#E7F0FF]'
                          : 'text-[#64748B] hover:text-[#050A38] hover:bg-[#F4F8FF]'
                      }`}
                    >
                      <Bookmark size={15} fill={isSaved ? 'currentColor' : 'none'} />
                    </button>
                  </div>

                  {/* Clickable Card Body -> direct Online CV link */}
                  <a
                    href={profileUrl}
                    className={`flex flex-col gap-3 flex-1 group rounded-xl ${FOCUS_RING}`}
                  >
                    {/* Clean Unboxed Metadata Line */}
                    {metaParts.length > 0 && (
                      <p className="text-xs text-[#64748B] line-clamp-1 tabular-nums">
                        {metaParts.join(' · ')}
                      </p>
                    )}

                    {/* Availability + Work Modes (plain readable text with icon, zero pill clutter) */}
                    <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                      <span
                        className={`inline-flex items-center gap-1.5 font-semibold ${
                          profile.availabilityStatus === 'immediate'
                            ? 'text-[#047857]'
                            : 'text-[#0B56A4]'
                        }`}
                      >
                        {profile.availabilityStatus === 'immediate' ? (
                          <CheckCircle2 size={13} />
                        ) : (
                          <Clock size={13} />
                        )}
                        <span>{getAvailabilityShortLabel(profile.availabilityStatus)}</span>
                      </span>
                      {profile.preferredWorkModes.length > 0 && (
                        <>
                          <span className="text-[#CBD5E1]" aria-hidden="true">·</span>
                          <span className="text-[#475569]">
                            {profile.preferredWorkModes.map(getWorkModeLabel).join(', ')}
                          </span>
                        </>
                      )}
                    </div>

                    {/* Summary */}
                    <p className="text-[13px] text-[#475569] leading-relaxed line-clamp-2 min-h-[40px]">
                      {profile.summary ||
                        (profile.experiences[0]
                          ? `${profile.experiences[0].role}${profile.experiences[0].company ? ` chez ${profile.experiences[0].company}` : ''}.`
                          : 'Profil détaillé disponible dans le CV complet.')}
                    </p>

                    {/* Skills as unboxed inline text */}
                    {profile.skills.length > 0 && (
                      <p className="text-xs text-[#334155] line-clamp-1">
                        <span className="font-semibold text-[#050A38]">Compétences : </span>
                        {profile.skills.slice(0, 5).join(' · ')}
                        {profile.skills.length > 5 ? ` · +${profile.skills.length - 5}` : ''}
                      </p>
                    )}

                    {profile.salaryExpectation && (
                      <p className="text-xs text-[#64748B] font-mono tabular-nums truncate">
                        Attente : {profile.salaryExpectation}
                      </p>
                    )}
                  </a>

                  {/* Footer Actions */}
                  <div className="pt-3.5 mt-auto border-t border-[#E1EAF8] flex items-center gap-2">
                    <a
                      href={profileUrl}
                      className={`flex-1 h-10 px-3.5 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <ExternalLink size={13} />
                      <span>Voir le CV</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => setContactProfile(profile)}
                      className={`h-10 px-3.5 rounded-xl border border-[#DCE7F0] bg-white hover:bg-[#F4F8FF] text-[#050A38] text-xs font-semibold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors ${FOCUS_RING}`}
                    >
                      <Mail size={13} className="text-[#0B56A4]" />
                      <span>Contacter</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          {canLoadMore && (
            <div className="pt-4 flex justify-center">
              <button
                type="button"
                disabled={loadingMore}
                onClick={() => void fetchTalents({ append: true })}
                className={`h-11 px-6 rounded-xl border border-[#DCE7F0] bg-white hover:bg-[#F4F8FF] text-[#050A38] text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors ${FOCUS_RING}`}
              >
                {loadingMore ? <Loader2 size={15} className="animate-spin" /> : <ArrowRight size={15} />}
                <span>
                  {loadingMore
                    ? 'Chargement…'
                    : `Afficher plus de profils (${total - items.length} restants)`}
                </span>
              </button>
            </div>
          )}
        </>
      )}

      {/* Profile Quick Preview Modal */}
      <AnimatePresence>
        {previewProfile && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={`Profil de ${previewProfile.fullName}`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setPreviewProfile(null)}
              className="fixed inset-0 bg-[#050A38]/45 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-2xl max-h-[88vh] bg-white rounded-2xl border border-[#E1EAF8] shadow-2xl flex flex-col overflow-hidden"
            >
              {/* Modal Header */}
              <div className="px-5 sm:px-6 py-5 border-b border-[#E1EAF8] flex items-start justify-between gap-4 shrink-0">
                <div className="flex items-start gap-4 min-w-0">
                  <TalentAvatar
                    fullName={previewProfile.fullName}
                    photoDataUrl={previewProfile.photoDataUrl}
                    size="lg"
                  />
                  <div className="min-w-0 space-y-1">
                    <h2 className="font-display text-xl font-bold text-[#050A38] leading-tight">
                      {previewProfile.fullName}
                    </h2>
                    <p className="text-sm font-medium text-[#475569]">{previewProfile.title}</p>
                    <p className="text-xs text-[#64748B] tabular-nums">
                      {[
                        previewProfile.location,
                        previewProfile.experienceYears !== null
                          ? formatExperienceYears(previewProfile.experienceYears)
                          : '',
                        previewProfile.targetSector || '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewProfile(null)}
                  aria-label="Fermer l’aperçu du profil"
                  className={`w-9 h-9 rounded-lg hover:bg-[#F4F8FF] text-[#64748B] hover:text-[#050A38] flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Modal Body */}
              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-6">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#334155] pb-4 border-b border-[#F1F5F9]">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#047857]">
                    <CheckCircle2 size={13} />
                    <span>{getAvailabilityLabel(previewProfile.availabilityStatus)}</span>
                  </span>
                  {previewProfile.preferredWorkModes.length > 0 && (
                    <span>
                      Modes : {previewProfile.preferredWorkModes.map(getWorkModeLabel).join(', ')}
                    </span>
                  )}
                  {previewProfile.salaryExpectation && (
                    <span className="font-mono tabular-nums">
                      Attente : {previewProfile.salaryExpectation}
                    </span>
                  )}
                </div>

                {previewProfile.summary && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#64748B]">Présentation</h3>
                    <p className="text-sm text-[#334155] leading-relaxed">
                      {previewProfile.summary}
                    </p>
                  </div>
                )}

                {previewProfile.skills.length > 0 && (
                  <div className="space-y-1.5">
                    <h3 className="text-xs font-semibold text-[#64748B]">Compétences clés</h3>
                    <p className="text-sm text-[#050A38] leading-relaxed">
                      {previewProfile.skills.join(' · ')}
                    </p>
                  </div>
                )}

                {previewProfile.experiences.length > 0 && (
                  <div className="space-y-3">
                    <h3 className="text-xs font-semibold text-[#64748B] inline-flex items-center gap-1.5">
                      <Briefcase size={13} />
                      <span>Expériences récentes</span>
                    </h3>
                    <div className="divide-y divide-[#F1F5F9] border-t border-b border-[#F1F5F9]">
                      {previewProfile.experiences.map((exp, idx) => (
                        <div key={idx} className="py-3 space-y-1">
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <div className="text-sm font-semibold text-[#050A38]">
                              {exp.role}
                              {exp.company ? ` — ${exp.company}` : ''}
                            </div>
                            {exp.period && (
                              <span className="text-xs font-mono tabular-nums text-[#64748B]">
                                {exp.period}
                              </span>
                            )}
                          </div>
                          {exp.description && (
                            <p className="text-xs text-[#475569] leading-relaxed">
                              {exp.description}
                            </p>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {previewProfile.education.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[#64748B] inline-flex items-center gap-1.5">
                        <GraduationCap size={13} />
                        <span>Formation</span>
                      </h3>
                      <div className="space-y-2">
                        {previewProfile.education.map((ed, idx) => (
                          <div key={idx} className="text-xs space-y-0.5">
                            <div className="font-semibold text-[#050A38]">{ed.degree}</div>
                            <div className="text-[#64748B]">
                              {[ed.school, ed.year].filter(Boolean).join(' · ')}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {previewProfile.languages.length > 0 && (
                    <div className="space-y-2">
                      <h3 className="text-xs font-semibold text-[#64748B] inline-flex items-center gap-1.5">
                        <Languages size={13} />
                        <span>Langues</span>
                      </h3>
                      <div className="space-y-1.5 text-xs text-[#334155]">
                        {previewProfile.languages.map((lang, idx) => (
                          <div key={idx}>
                            <span className="font-semibold text-[#050A38]">{lang.name}</span>
                            {lang.level ? ` · ${lang.level}` : ''}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-5 sm:px-6 py-4 border-t border-[#E1EAF8] bg-[#F8FAFF] flex flex-wrap items-center justify-between gap-3 shrink-0">
                <a
                  href={`/?cv=${encodeURIComponent(previewProfile.slug)}&src=directory`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`h-10 px-4 rounded-xl border border-[#DCE7F0] bg-white hover:bg-[#F4F8FF] text-[#050A38] text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${FOCUS_RING}`}
                >
                  <ExternalLink size={14} className="text-[#0B56A4]" />
                  <span>Ouvrir le CV complet</span>
                </a>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => toggleShortlist(previewProfile.slug)}
                    className={`h-10 px-3.5 rounded-xl border text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING} ${
                      shortlist.includes(previewProfile.slug)
                        ? 'bg-[#E7F0FF] border-[#0B56A4]/35 text-[#0B56A4]'
                        : 'bg-white border-[#DCE7F0] text-[#475569] hover:text-[#050A38]'
                    }`}
                  >
                    <Bookmark
                      size={13}
                      fill={shortlist.includes(previewProfile.slug) ? 'currentColor' : 'none'}
                    />
                    <span>{shortlist.includes(previewProfile.slug) ? 'Enregistré' : 'Enregistrer'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      const target = previewProfile;
                      setPreviewProfile(null);
                      setContactProfile(target);
                    }}
                    className={`h-10 px-5 rounded-xl bg-[#050A38] hover:bg-[#0B56A4] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${FOCUS_RING}`}
                  >
                    <Mail size={14} />
                    <span>Contacter ce talent</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Direct Contact Modal (reuses protected OnlineCvContactForm) */}
      <AnimatePresence>
        {contactProfile && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6"
            role="dialog"
            aria-modal="true"
            aria-label={`Contacter ${contactProfile.fullName}`}
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setContactProfile(null)}
              className="fixed inset-0 bg-[#050A38]/45 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <motion.div
              initial={{ opacity: 0, y: 12, scale: 0.985 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.985 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-full max-w-xl bg-white rounded-2xl border border-[#E1EAF8] shadow-2xl overflow-hidden"
            >
              <div className="px-5 sm:px-6 py-4 border-b border-[#E1EAF8] flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="font-display text-base font-bold text-[#050A38] truncate">
                    Contacter {contactProfile.fullName}
                  </h2>
                  <p className="text-xs text-[#64748B] truncate">{contactProfile.title}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setContactProfile(null)}
                  aria-label="Fermer le formulaire de contact"
                  className={`w-9 h-9 rounded-lg hover:bg-[#F4F8FF] text-[#64748B] hover:text-[#050A38] flex items-center justify-center shrink-0 cursor-pointer ${FOCUS_RING}`}
                >
                  <X size={18} />
                </button>
              </div>
              <div className="p-5 sm:p-6">
                <OnlineCvContactForm
                  slug={contactProfile.slug}
                  source="directory"
                  surface="classic"
                />
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
