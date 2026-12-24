import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  FileEdit,
  KeyRound,
  MoreHorizontal,
  PanelLeftClose,
  Pencil,
  Pin,
  PinOff,
  Search,
  SlidersHorizontal,
  SquarePen,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type { StudioTargetOption } from './StudioAgentPanel';
import { groupThreadsByRecency, type StudioThread } from './studioThreads';

interface StudioHistorySidebarProps {
  open: boolean;
  mobileOpen: boolean;
  onToggleDesktop: () => void;
  onCloseMobile: () => void;
  workspaceMode: 'agent' | 'cv';
  onSwitchMode: (mode: 'agent' | 'cv') => void;
  threads: StudioThread[];
  activeThreadId: string | null;
  onNewChat: () => void;
  onSelectThread: (threadId: string) => void;
  onRenameThread: (threadId: string, newTitle: string) => void;
  onTogglePinThread: (threadId: string) => void;
  onDeleteThread: (threadId: string) => void;
  toolsCount: number;
  onOpenCatalog: () => void;
  availableCvs: StudioTargetOption[];
  availableLetters: StudioTargetOption[];
  availablePortfolios: StudioTargetOption[];
  selectedCvId: string;
  onSelectCvId: (id: string) => void;
  selectedLetterId: string;
  onSelectLetterId: (id: string) => void;
  selectedPortfolioId: string;
  onSelectPortfolioId: (id: string) => void;
  hasSavedGroqKey: boolean;
  onOpenGroqKeyModal: () => void;
  userDisplayName: string;
  userEmail?: string;
}

const FOCUS_RING =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B56A4]/35 focus-visible:ring-offset-1';

export function StudioHistorySidebar({
  open,
  mobileOpen,
  onToggleDesktop,
  onCloseMobile,
  workspaceMode,
  onSwitchMode,
  threads,
  activeThreadId,
  onNewChat,
  onSelectThread,
  onRenameThread,
  onTogglePinThread,
  onDeleteThread,
  toolsCount,
  onOpenCatalog,
  availableCvs,
  availableLetters,
  availablePortfolios,
  selectedCvId,
  onSelectCvId,
  selectedLetterId,
  onSelectLetterId,
  selectedPortfolioId,
  onSelectPortfolioId,
  hasSavedGroqKey,
  onOpenGroqKeyModal,
  userDisplayName,
  userEmail,
}: StudioHistorySidebarProps) {
  const [search, setSearch] = useState('');
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState('');
  const [contextExpanded, setContextExpanded] = useState(false);
  const editInputRef = useRef<HTMLInputElement | null>(null);
  const menuContainerRef = useRef<HTMLDivElement | null>(null);

  const groups = useMemo(
    () => groupThreadsByRecency(threads, search),
    [threads, search]
  );

  const hasAnyTargets =
    availableCvs.length > 0 ||
    availableLetters.length > 0 ||
    availablePortfolios.length > 0;

  const activeTargetsCount =
    (selectedCvId ? 1 : 0) +
    (selectedLetterId ? 1 : 0) +
    (selectedPortfolioId ? 1 : 0);

  const userInitial = useMemo(() => {
    const clean = (userDisplayName || userEmail || 'U').trim();
    return clean.charAt(0).toUpperCase();
  }, [userDisplayName, userEmail]);

  useEffect(() => {
    if (editingId) {
      editInputRef.current?.focus();
      editInputRef.current?.select();
    }
  }, [editingId]);

  useEffect(() => {
    if (!menuOpenId) return;
    const onOutside = (e: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(e.target as Node)
      ) {
        setMenuOpenId(null);
      }
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, [menuOpenId]);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseMobile();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mobileOpen, onCloseMobile]);

  const commitRename = (threadId: string) => {
    const clean = editDraft.trim();
    if (clean) {
      onRenameThread(threadId, clean);
    }
    setEditingId(null);
    setEditDraft('');
  };

  const renderSidebarBody = (isMobileDrawer: boolean) => (
    <div className="flex flex-col h-full w-full bg-[#F8FAFD] text-[#050A38] select-none">
      {/* Top Bar: Toggle + New Chat */}
      <div className="h-[52px] px-3 flex items-center justify-between gap-2 shrink-0">
        <button
          type="button"
          onClick={isMobileDrawer ? onCloseMobile : onToggleDesktop}
          aria-label="Masquer l’historique"
          title="Masquer l’historique"
          className={`w-9 h-9 rounded-lg hover:bg-[#EBF2FC] text-[#475569] hover:text-[#050A38] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          {isMobileDrawer ? <X size={17} /> : <PanelLeftClose size={17} />}
        </button>

        <button
          type="button"
          onClick={() => {
            onNewChat();
            if (isMobileDrawer) onCloseMobile();
          }}
          aria-label="Nouveau chat"
          title="Nouveau chat"
          className={`w-9 h-9 rounded-lg hover:bg-[#EBF2FC] text-[#475569] hover:text-[#050A38] flex items-center justify-center cursor-pointer transition-colors ${FOCUS_RING}`}
        >
          <SquarePen size={17} />
        </button>
      </div>

      {/* Primary ChatGPT-Style Navigation Actions */}
      <div className="px-2 pb-2 space-y-0.5 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            if (isMobileDrawer) onCloseMobile();
          }}
          className={`w-full h-9 px-2.5 rounded-lg text-[13px] font-medium flex items-center gap-2.5 text-left transition-colors cursor-pointer ${FOCUS_RING} ${
            workspaceMode === 'agent' && !activeThreadId
              ? 'bg-[#EAF2FE] text-[#050A38]'
              : 'text-[#1E293B] hover:bg-[#EEF4FC]'
          }`}
        >
          <SquarePen size={15} className="text-[#0B56A4] shrink-0" />
          <span className="truncate">Nouveau chat</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onSwitchMode('cv');
            if (isMobileDrawer) onCloseMobile();
          }}
          className={`w-full h-9 px-2.5 rounded-lg text-[13px] font-medium flex items-center gap-2.5 text-left transition-colors cursor-pointer ${FOCUS_RING} ${
            workspaceMode === 'cv'
              ? 'bg-[#EAF2FE] text-[#050A38]'
              : 'text-[#1E293B] hover:bg-[#EEF4FC]'
          }`}
        >
          <FileEdit size={15} className="text-[#475569] shrink-0" />
          <span className="truncate">Import &amp; Création CV</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onOpenCatalog();
            if (isMobileDrawer) onCloseMobile();
          }}
          className={`w-full h-9 px-2.5 rounded-lg text-[13px] font-medium flex items-center justify-between gap-2 text-left text-[#1E293B] hover:bg-[#EEF4FC] transition-colors cursor-pointer ${FOCUS_RING}`}
        >
          <span className="inline-flex items-center gap-2.5 min-w-0">
            <Wrench size={15} className="text-[#475569] shrink-0" />
            <span className="truncate">Outils &amp; Prompts</span>
          </span>
          <span className="font-mono text-[11px] tabular-nums text-[#64748B] shrink-0">
            {toolsCount}
          </span>
        </button>
      </div>

      {/* History Search */}
      <div className="px-3 pb-2.5 shrink-0">
        <div className="relative">
          <Search
            size={13}
            className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#64748B] pointer-events-none"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Rechercher…"
            aria-label="Rechercher dans l’historique"
            className={`w-full h-8 pl-8 pr-2.5 rounded-lg bg-white border border-[#E1EAF8] text-xs text-[#050A38] placeholder:text-[#94A3B8] focus:border-[#0B56A4] ${FOCUS_RING}`}
          />
        </div>
      </div>

      {/* Scrollable Conversation History */}
      <div
        ref={menuContainerRef}
        className="flex-1 overflow-y-auto px-2 pb-3 space-y-4 min-h-0"
      >
        {groups.length === 0 ? (
          <div className="px-3 py-8 text-center space-y-1">
            <p className="text-xs font-medium text-[#64748B]">
              {search.trim()
                ? 'Aucune conversation trouvée'
                : 'Votre historique apparaîtra ici'}
            </p>
            {!search.trim() && (
              <p className="text-[11px] text-[#94A3B8] leading-relaxed">
                Envoyez un premier message pour démarrer une discussion.
              </p>
            )}
          </div>
        ) : (
          groups.map((group) => (
            <div key={group.bucket} className="space-y-0.5">
              <div className="px-2.5 pb-1 text-[11px] font-medium text-[#64748B] flex items-center gap-1.5">
                {group.bucket === 'pinned' && <Pin size={10} className="shrink-0" />}
                <span>{group.label}</span>
              </div>

              {group.items.map((thread) => {
                const isActive =
                  workspaceMode === 'agent' && thread.id === activeThreadId;
                const isEditing = editingId === thread.id;
                const isMenuOpen = menuOpenId === thread.id;

                return (
                  <div
                    key={thread.id}
                    className={`group relative rounded-lg transition-colors ${
                      isActive
                        ? 'bg-[#E7F0FF] text-[#050A38]'
                        : 'text-[#334155] hover:bg-[#EEF4FC]'
                    }`}
                  >
                    {isEditing ? (
                      <div className="px-2 py-1">
                        <input
                          ref={editInputRef}
                          type="text"
                          value={editDraft}
                          onChange={(e) => setEditDraft(e.target.value)}
                          onBlur={() => commitRename(thread.id)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              commitRename(thread.id);
                            } else if (e.key === 'Escape') {
                              setEditingId(null);
                              setEditDraft('');
                            }
                          }}
                          className="w-full h-7 px-2 rounded-md bg-white border border-[#0B56A4] text-xs text-[#050A38] focus:outline-none"
                        />
                      </div>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectThread(thread.id);
                            if (isMobileDrawer) onCloseMobile();
                          }}
                          title={thread.title}
                          className={`w-full h-9 pl-2.5 pr-8 text-left text-[12.5px] leading-none flex items-center rounded-lg cursor-pointer ${
                            isActive ? 'font-semibold text-[#050A38]' : 'font-normal'
                          } ${FOCUS_RING}`}
                        >
                          <span className="truncate">{thread.title}</span>
                        </button>

                        <button
                          type="button"
                          aria-label={`Options pour ${thread.title}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setMenuOpenId(isMenuOpen ? null : thread.id);
                          }}
                          className={`absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 rounded-md flex items-center justify-center text-[#64748B] hover:text-[#050A38] hover:bg-white/80 cursor-pointer transition-opacity ${
                            isActive || isMenuOpen
                              ? 'opacity-100'
                              : 'opacity-0 group-hover:opacity-100 focus-visible:opacity-100'
                          }`}
                        >
                          <MoreHorizontal size={14} />
                        </button>
                      </>
                    )}

                    {/* Thread Action Menu */}
                    <AnimatePresence>
                      {isMenuOpen && !isEditing && (
                        <motion.div
                          initial={{ opacity: 0, scale: 0.96, y: -2 }}
                          animate={{ opacity: 1, scale: 1, y: 0 }}
                          exit={{ opacity: 0, scale: 0.96, y: -2 }}
                          transition={{ duration: 0.12 }}
                          className="absolute right-1 top-full mt-1 z-30 w-40 rounded-xl bg-white border border-[#E1EAF8] shadow-lg shadow-[#050A38]/10 p-1 space-y-0.5"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              setEditingId(thread.id);
                              setEditDraft(thread.title);
                            }}
                            className="w-full h-8 px-2.5 rounded-lg hover:bg-[#F4F8FF] text-xs text-[#1E293B] flex items-center gap-2 cursor-pointer"
                          >
                            <Pencil size={12} className="text-[#64748B]" />
                            <span>Renommer</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              onTogglePinThread(thread.id);
                            }}
                            className="w-full h-8 px-2.5 rounded-lg hover:bg-[#F4F8FF] text-xs text-[#1E293B] flex items-center gap-2 cursor-pointer"
                          >
                            {thread.pinned ? (
                              <>
                                <PinOff size={12} className="text-[#64748B]" />
                                <span>Désépingler</span>
                              </>
                            ) : (
                              <>
                                <Pin size={12} className="text-[#64748B]" />
                                <span>Épingler</span>
                              </>
                            )}
                          </button>
                          <div className="my-0.5 border-t border-[#F1F5F9]" />
                          <button
                            type="button"
                            onClick={() => {
                              setMenuOpenId(null);
                              onDeleteThread(thread.id);
                            }}
                            className="w-full h-8 px-2.5 rounded-lg hover:bg-red-50 text-xs text-red-700 flex items-center gap-2 cursor-pointer"
                          >
                            <Trash2 size={12} />
                            <span>Supprimer</span>
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>
          ))
        )}
      </div>

      {/* Bottom Sticky Sidebar Footer */}
      <div className="border-t border-[#E1EAF8] p-2.5 space-y-1.5 shrink-0 bg-[#F8FAFD]">
        {hasAnyTargets && (
          <div>
            <button
              type="button"
              onClick={() => setContextExpanded((v) => !v)}
              className={`w-full h-8 px-2.5 rounded-lg hover:bg-[#EEF4FC] text-xs text-[#334155] flex items-center justify-between gap-2 cursor-pointer transition-colors ${FOCUS_RING}`}
            >
              <span className="inline-flex items-center gap-2 min-w-0">
                <SlidersHorizontal size={13} className="text-[#64748B] shrink-0" />
                <span className="truncate font-medium">Documents actifs</span>
              </span>
              <span className="inline-flex items-center gap-1 shrink-0 text-[11px] font-mono tabular-nums text-[#64748B]">
                <span>{activeTargetsCount}</span>
                <ChevronDown
                  size={12}
                  className={`transition-transform ${contextExpanded ? 'rotate-180' : ''}`}
                />
              </span>
            </button>

            <AnimatePresence initial={false}>
              {contextExpanded && (
                <motion.div
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.14 }}
                  className="px-2 pt-2 pb-1 space-y-2"
                >
                  {availableCvs.length > 0 && (
                    <label className="block space-y-1">
                      <span className="text-[10.5px] font-medium text-[#64748B]">CV actif</span>
                      <select
                        value={selectedCvId}
                        onChange={(e) => onSelectCvId(e.target.value)}
                        className="w-full h-8 px-2 rounded-lg bg-white border border-[#E1EAF8] text-[11.5px] text-[#050A38] focus:border-[#0B56A4] focus:outline-none"
                      >
                        <option value="">Aucun CV</option>
                        {availableCvs.map((cv) => (
                          <option key={cv.id} value={cv.id}>
                            {cv.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {availableLetters.length > 0 && (
                    <label className="block space-y-1">
                      <span className="text-[10.5px] font-medium text-[#64748B]">Lettre active</span>
                      <select
                        value={selectedLetterId}
                        onChange={(e) => onSelectLetterId(e.target.value)}
                        className="w-full h-8 px-2 rounded-lg bg-white border border-[#E1EAF8] text-[11.5px] text-[#050A38] focus:border-[#0B56A4] focus:outline-none"
                      >
                        <option value="">Aucune lettre</option>
                        {availableLetters.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                  {availablePortfolios.length > 0 && (
                    <label className="block space-y-1">
                      <span className="text-[10.5px] font-medium text-[#64748B]">CV en ligne</span>
                      <select
                        value={selectedPortfolioId}
                        onChange={(e) => onSelectPortfolioId(e.target.value)}
                        className="w-full h-8 px-2 rounded-lg bg-white border border-[#E1EAF8] text-[11.5px] text-[#050A38] focus:border-[#0B56A4] focus:outline-none"
                      >
                        <option value="">Aucun portfolio</option>
                        {availablePortfolios.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </label>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <button
          type="button"
          onClick={() => {
            onOpenGroqKeyModal();
            if (isMobileDrawer) onCloseMobile();
          }}
          className={`w-full h-8 px-2.5 rounded-lg hover:bg-[#EEF4FC] text-xs font-medium flex items-center justify-between gap-2 cursor-pointer transition-colors ${FOCUS_RING} ${
            hasSavedGroqKey ? 'text-emerald-800' : 'text-amber-800'
          }`}
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <KeyRound size={13} className="shrink-0" />
            <span className="truncate">
              {hasSavedGroqKey ? 'Clé Groq active' : 'Configurer clé Groq'}
            </span>
          </span>
        </button>

        <div className="pt-1.5 border-t border-[#E1EAF8] flex items-center gap-2.5 px-2 py-1">
          <span
            aria-hidden="true"
            className="w-7 h-7 rounded-full bg-[#050A38] text-white text-[11px] font-display font-bold flex items-center justify-center shrink-0"
          >
            {userInitial}
          </span>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#050A38] truncate">
              {userDisplayName}
            </div>
            {userEmail && (
              <div className="text-[10.5px] text-[#64748B] truncate">{userEmail}</div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Persistent Collapsible Rail */}
      {open && (
        <aside
          aria-label="Historique des conversations Studio AI"
          className="hidden lg:flex w-[264px] shrink-0 h-full border-r border-[#E1EAF8] flex-col"
        >
          {renderSidebarBody(false)}
        </aside>
      )}

      {/* Mobile / Tablet Slide-over Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="no-print lg:hidden fixed inset-0 z-50 flex">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={onCloseMobile}
              className="fixed inset-0 bg-[#050A38]/35 backdrop-blur-[1px]"
              aria-hidden="true"
            />
            <motion.aside
              role="dialog"
              aria-modal="true"
              aria-label="Historique des conversations Studio AI"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 w-[280px] max-w-[85vw] h-full border-r border-[#E1EAF8] shadow-2xl shadow-[#050A38]/15 flex flex-col"
            >
              {renderSidebarBody(true)}
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
