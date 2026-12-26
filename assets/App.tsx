/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AspectRatioOption,
  Lang,
  ScreenId,
  UserSettings,
  VyroAsset,
  VyroProject,
  WorkingMode,
} from './types/vyro';
import {
  INITIAL_ASSETS,
  INITIAL_PROJECTS,
  INITIAL_SETTINGS,
  STITCH_IMAGES,
} from './data/seed';
import { formatShortDuration } from './data/i18n';
import { AppShell } from './components/AppShell';
import { LandingPage } from './screens/LandingPage';
import { DashboardScreen } from './screens/DashboardScreen';
import { CreativeStudioScreen } from './screens/CreativeStudioScreen';
import { AssetLibraryScreen } from './screens/AssetLibraryScreen';
import { ProjectPreviewScreen } from './screens/ProjectPreviewScreen';
import { SettingsScreen } from './screens/SettingsScreen';

const STORAGE_KEYS = {
  lang: 'vyro_lang_v1',
  projects: 'vyro_projects_v1',
  assets: 'vyro_assets_v1',
  settings: 'vyro_settings_v1',
  activeProjectId: 'vyro_active_project_v1',
};

function loadJSON<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

const VALID_SCREENS: ScreenId[] = [
  'landing',
  'dashboard',
  'projects',
  'studio',
  'assets',
  'preview',
  'settings',
];

function getInitialScreen(): ScreenId {
  const hash = window.location.hash.replace('#', '') as ScreenId;
  return VALID_SCREENS.includes(hash) ? hash : 'landing';
}

export default function App() {
  const [screen, setScreen] = useState<ScreenId>(getInitialScreen);
  const [lang, setLang] = useState<Lang>(() => {
    const saved = window.localStorage.getItem(STORAGE_KEYS.lang);
    return saved === 'fa' ? 'fa' : 'en';
  });
  const [projects, setProjects] = useState<VyroProject[]>(() =>
    loadJSON<VyroProject[]>(STORAGE_KEYS.projects, INITIAL_PROJECTS)
  );
  const [assets, setAssets] = useState<VyroAsset[]>(() =>
    loadJSON<VyroAsset[]>(STORAGE_KEYS.assets, INITIAL_ASSETS)
  );
  const [settings, setSettings] = useState<UserSettings>(() =>
    loadJSON<UserSettings>(STORAGE_KEYS.settings, INITIAL_SETTINGS)
  );
  const [activeProjectId, setActiveProjectId] = useState<string>(() => {
    const saved = window.localStorage.getItem(STORAGE_KEYS.activeProjectId);
    return saved || INITIAL_PROJECTS[0].id;
  });
  const [workingMode, setWorkingMode] = useState<WorkingMode>(settings.defaultMode);
  const [toast, setToast] = useState<{ en: string; fa: string } | null>(null);
  const [undoStack, setUndoStack] = useState<VyroProject[]>([]);
  const [redoStack, setRedoStack] = useState<VyroProject[]>([]);
  const [notifications, setNotifications] = useState([
    {
      id: 'n1',
      textEn: 'Kyoto Autumn Reel awaits approval on Step 3.',
      textFa: 'ریلز پاییز کیوتو در انتظار تایید مرحله ۳ است.',
      time: '10:12',
    },
    {
      id: 'n2',
      textEn: 'Aurora EV Launch Spot finished 4K render.',
      textFa: 'تیزر معرفی خودرو آئورورا آماده خروجی 4K شد.',
      time: '09:31',
    },
  ]);

  // Persist to localStorage
  useEffect(() => {
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
    window.localStorage.setItem(STORAGE_KEYS.lang, lang);
  }, [lang]);

  useEffect(() => {
    const titles: Record<ScreenId, string> = {
      landing: 'VYRO | AI Creative Studio',
      dashboard: 'Dashboard — VYRO Creative Studio',
      projects: 'My Projects — VYRO Creative Studio',
      studio: 'Creative Studio — VYRO',
      assets: 'Asset Library — VYRO Creative Studio',
      preview: 'Project Preview — VYRO Creative Studio',
      settings: 'Settings — VYRO Creative Studio',
    };
    document.title = titles[screen];
  }, [screen]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.projects, JSON.stringify(projects));
    } catch {
      // Ignore storage quota errors from large uploaded images
    }
  }, [projects]);

  useEffect(() => {
    try {
      const persistable = assets.filter((a) => !a.imageUrl?.startsWith('blob:'));
      window.localStorage.setItem(STORAGE_KEYS.assets, JSON.stringify(persistable));
    } catch {
      // Ignore storage quota errors
    }
  }, [assets]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.settings, JSON.stringify(settings));
    } catch {
      // Ignore storage quota errors
    }
  }, [settings]);

  useEffect(() => {
    window.localStorage.setItem(STORAGE_KEYS.activeProjectId, activeProjectId);
  }, [activeProjectId]);

  useEffect(() => {
    const handleHash = () => {
      const hash = window.location.hash.replace('#', '') as ScreenId;
      if (VALID_SCREENS.includes(hash)) setScreen(hash);
    };
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const showToast = useCallback((en: string, fa: string) => {
    setToast({ en, fa });
    window.setTimeout(() => {
      setToast((prev) => (prev?.en === en ? null : prev));
    }, 2800);
  }, []);

  const activeProject = useMemo(
    () => projects.find((p) => p.id === activeProjectId) || projects[0],
    [projects, activeProjectId]
  );

  const navigate = useCallback((nextScreen: ScreenId, projectId?: string) => {
    if (projectId) {
      setActiveProjectId(projectId);
      setUndoStack([]);
      setRedoStack([]);
    }
    setScreen(nextScreen);
    window.location.hash = nextScreen;
    window.scrollTo({ top: 0 });
  }, []);

  const handleUpdateProject = useCallback(
    (updated: VyroProject, recordHistory = true) => {
      if (recordHistory) {
        setUndoStack((prev) => [...prev.slice(-19), activeProject]);
        setRedoStack([]);
      }
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
    },
    [activeProject]
  );

  const handleUndo = useCallback(() => {
    setUndoStack((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setRedoStack((r) => [...r, activeProject]);
      setProjects((ps) => ps.map((p) => (p.id === previous.id ? previous : p)));
      return prev.slice(0, -1);
    });
  }, [activeProject]);

  const handleRedo = useCallback(() => {
    setRedoStack((prev) => {
      if (prev.length === 0) return prev;
      const restored = prev[prev.length - 1];
      setUndoStack((u) => [...u, activeProject]);
      setProjects((ps) => ps.map((p) => (p.id === restored.id ? restored : p)));
      return prev.slice(0, -1);
    });
  }, [activeProject]);

  const handleCreateProject = useCallback(
    (params: {
      prompt: string;
      aspectRatio?: AspectRatioOption;
      durationSec?: number;
      categoryEn?: string;
      categoryFa?: string;
      thumbnail?: string;
    }) => {
      const durationSec = params.durationSec || 30;
      const aspectRatio = params.aspectRatio || '16:9';
      const thumbnail = params.thumbnail || STITCH_IMAGES.heroStudio;
      const shortTitle =
        params.prompt.length > 36 ? `${params.prompt.slice(0, 36)}…` : params.prompt;
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      const newProject: VyroProject = {
        id: `proj-${Date.now()}`,
        titleEn: shortTitle,
        titleFa: shortTitle,
        categoryEn: params.categoryEn || 'AI Production',
        categoryFa: params.categoryFa || 'تولید هوشمند',
        durationLabel: formatShortDuration(durationSec),
        durationSec,
        modifiedEn: 'Modified just now',
        modifiedFa: 'ویرایش هم‌اکنون',
        status: settings.defaultMode === 'autopilot' ? 'progress' : 'approval',
        aspectRatio,
        resolution: '4K 60fps',
        fps: 24,
        version: 'v1.0',
        lutLabel: 'Kodak 2383 Warm Film LUT',
        lutFilter: 'contrast(1.08) saturate(1.16) sepia(0.1)',
        titleOverlay: 'VYRO · NEW CUT',
        hasZoomEffect: false,
        thumbnail,
        bookmarked: false,
        clips: [
          {
            id: `c1-${Date.now()}`,
            label: 'Scene_01_Hero',
            durationSec: Math.round(durationSec / 3),
            startSec: 0,
            imageUrl: thumbnail,
            category: 'video',
          },
          {
            id: `c2-${Date.now()}`,
            label: 'Scene_02_Detail',
            durationSec: Math.round(durationSec / 3),
            startSec: Math.round(durationSec / 3),
            imageUrl: STITCH_IMAGES.kyotoTravel,
            category: 'video',
          },
          {
            id: `c3-${Date.now()}`,
            label: 'Scene_03_Outro',
            durationSec: Math.round(durationSec / 3),
            startSec: Math.round((durationSec * 2) / 3),
            imageUrl: STITCH_IMAGES.auroraCommercial,
            category: 'video',
          },
        ],
        planSteps: [
          {
            id: `ps1-${Date.now()}`,
            titleEn: 'Analyze prompt & select hero shots',
            titleFa: 'تحلیل دستور و انتخاب بهترین نماها',
            detail: 'V1 · 3 scenes mapped',
            track: 'V1',
            status: 'completed',
            actionType: 'select',
          },
          {
            id: `ps2-${Date.now()}`,
            titleEn: 'Apply matching cinematic LUT',
            titleFa: 'اعمال اصلاح رنگ سینمایی هماهنگ',
            detail: 'FX · Kodak 2383 Warm LUT',
            track: 'FX',
            status: settings.defaultMode === 'autopilot' ? 'completed' : 'awaiting',
            actionType: 'lut',
          },
          {
            id: `ps3-${Date.now()}`,
            titleEn: 'Add opening title & sound design',
            titleFa: 'افزودن عنوان آغازین و طراحی صدا',
            detail: 'T1 / A1 · Kinetic title + score',
            track: 'T1',
            status: 'pending',
            actionType: 'title',
          },
        ],
        messages: [
          {
            id: `m-u-${Date.now()}`,
            role: 'user',
            textEn: params.prompt,
            textFa: params.prompt,
            timestamp: nowTime,
          },
          {
            id: `m-a-${Date.now()}`,
            role: 'agent',
            textEn: "I've created your project timeline and drafted a structured editing plan.",
            textFa: 'تایم‌لاین پروژه ساخته شد و برنامه تدوین پیشنهادی آماده است.',
            timestamp: nowTime,
          },
        ],
      };

      setProjects((prev) => [newProject, ...prev]);
      setActiveProjectId(newProject.id);
      setWorkingMode(settings.defaultMode);
      setUndoStack([]);
      setRedoStack([]);
      navigate('studio');
      showToast('New project created in Studio.', 'پروژه جدید در استودیو ساخته شد.');
    },
    [navigate, settings.defaultMode, showToast]
  );

  const handleUploadAsset = useCallback(
    (asset: VyroAsset) => {
      setAssets((prev) => [asset, ...prev]);
      showToast(`Uploaded ${asset.name}`, `فایل ${asset.name} بارگذاری شد`);
    },
    [showToast]
  );

  const handleUseInStudio = useCallback(
    (asset: VyroAsset) => {
      if (asset.imageUrl && activeProject) {
        const nextClip = {
          id: `clip-${Date.now()}`,
          label: asset.name.replace(/\.[^.]+$/, ''),
          durationSec: 8,
          startSec: activeProject.durationSec,
          imageUrl: asset.imageUrl,
          category: 'video' as const,
        };
        handleUpdateProject({
          ...activeProject,
          durationSec: activeProject.durationSec + 8,
          durationLabel: formatShortDuration(activeProject.durationSec + 8),
          clips: [...activeProject.clips, nextClip],
        });
      }
      navigate('studio');
      showToast(`Added ${asset.name} to timeline.`, `${asset.name} به تایم‌لاین اضافه شد.`);
    },
    [activeProject, handleUpdateProject, navigate, showToast]
  );

  const handleApplyRevisionFromPreview = useCallback(
    (commandText: string) => {
      const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      const lower = commandText.toLowerCase();
      let lutFilter = activeProject.lutFilter;
      let hasZoomEffect = activeProject.hasZoomEffect;
      if (lower.includes('shadow') || lower.includes('deep') || lower.includes('سایه')) {
        lutFilter = 'contrast(1.2) saturate(1.14) brightness(0.93)';
      } else if (lower.includes('zoom') || lower.includes('زوم')) {
        hasZoomEffect = true;
      }

      handleUpdateProject({
        ...activeProject,
        lutFilter,
        hasZoomEffect,
        status: 'approval',
        modifiedEn: 'Modified just now',
        modifiedFa: 'ویرایش هم‌اکنون',
        planSteps: [
          ...activeProject.planSteps,
          {
            id: `rev-${Date.now()}`,
            titleEn: commandText.length > 44 ? `${commandText.slice(0, 44)}…` : commandText,
            titleFa: commandText.length > 44 ? `${commandText.slice(0, 44)}…` : commandText,
            detail: 'Preview Revision · Awaiting approval',
            track: 'FX',
            status: 'awaiting',
            actionType: 'lut',
          },
        ],
        messages: [
          ...activeProject.messages,
          {
            id: `rev-u-${Date.now()}`,
            role: 'user',
            textEn: commandText,
            textFa: commandText,
            timestamp: nowTime,
          },
          {
            id: `rev-a-${Date.now() + 1}`,
            role: 'agent',
            textEn: 'Applied your revision request from Preview. Ready for review in Studio.',
            textFa: 'درخواست اصلاح شما از پیش‌نمایش اعمال شد و در استودیو آماده بازبینی است.',
            timestamp: nowTime,
          },
        ],
      });
      navigate('studio');
      showToast('Revision applied in Creative Studio.', 'اصلاح در استودیو خلاقیت اعمال شد.');
    },
    [activeProject, handleUpdateProject, navigate, showToast]
  );

  const storageUsedGB = useMemo(() => {
    const baseMB = assets.reduce((acc, item) => acc + item.sizeMB, 0);
    return Math.max(14.2, +(baseMB / 1024 + 4.6).toFixed(1));
  }, [assets]);

  return (
    <>
      {screen === 'landing' && (
        <LandingPage lang={lang} onLangChange={setLang} onNavigate={navigate} />
      )}

      {(screen === 'dashboard' || screen === 'projects') && (
        <AppShell
          activeScreen={screen}
          lang={lang}
          onLangChange={setLang}
          onNavigate={navigate}
          settings={settings}
          sidebarVariant="workspace"
          notifications={notifications}
          onClearNotifications={() => setNotifications([])}
        >
          <DashboardScreen
            mode={screen === 'projects' ? 'projects' : 'overview'}
            lang={lang}
            projects={projects}
            onOpenProject={(id, target) => navigate(target, id)}
            onCreateProject={handleCreateProject}
            onNavigate={navigate}
          />
        </AppShell>
      )}

      {screen === 'studio' && activeProject && (
        <CreativeStudioScreen
          lang={lang}
          onLangChange={setLang}
          project={activeProject}
          assets={assets}
          workingMode={workingMode}
          onWorkingModeChange={setWorkingMode}
          onUpdateProject={handleUpdateProject}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onNavigate={navigate}
          onExportToast={() => {
            navigate('preview');
            showToast('Opened Master Preview for export.', 'پیش‌نمایش نهایی برای خروجی باز شد.');
          }}
        />
      )}

      {screen === 'assets' && (
        <AppShell
          activeScreen="assets"
          lang={lang}
          onLangChange={setLang}
          onNavigate={navigate}
          settings={settings}
          sidebarVariant="assets"
          storageUsedGB={storageUsedGB}
          storageMaxGB={50}
          notifications={notifications}
          onClearNotifications={() => setNotifications([])}
        >
          <AssetLibraryScreen
            lang={lang}
            assets={assets}
            onUploadAsset={handleUploadAsset}
            onUseInStudio={handleUseInStudio}
          />
        </AppShell>
      )}

      {screen === 'preview' && activeProject && (
        <ProjectPreviewScreen
          lang={lang}
          onLangChange={setLang}
          project={activeProject}
          onToggleBookmark={() =>
            handleUpdateProject({ ...activeProject, bookmarked: !activeProject.bookmarked }, false)
          }
          onApplyRevision={handleApplyRevisionFromPreview}
          onNavigate={navigate}
          onToast={showToast}
        />
      )}

      {screen === 'settings' && (
        <AppShell
          activeScreen="settings"
          lang={lang}
          onLangChange={setLang}
          onNavigate={navigate}
          settings={settings}
          sidebarVariant="settings"
          notifications={notifications}
          onClearNotifications={() => setNotifications([])}
        >
          <SettingsScreen
            lang={lang}
            onLangChange={setLang}
            settings={settings}
            onUpdateSettings={(partial) => {
              setSettings((prev) => ({ ...prev, ...partial }));
              if (partial.defaultMode) setWorkingMode(partial.defaultMode);
            }}
            onToast={showToast}
          />
        </AppShell>
      )}

      {/* Subtle Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 end-6 z-50 px-gutter-md py-2.5 rounded-md bg-surface-container border border-secondary/50 text-on-surface shadow-2xl font-label text-label-md"
        >
          {lang === 'fa' ? toast.fa : toast.en}
        </div>
      )}
    </>
  );
}
