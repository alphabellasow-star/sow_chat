import React, { useEffect, useRef, useState } from 'react';
import { sendPasswordResetEmail } from 'firebase/auth';
import {
  ArrowLeft,
  Ban,
  Bell,
  Camera,
  Check,
  ChevronRight,
  Download,
  FileText,
  Flag,
  HelpCircle,
  ImagePlus,
  Info,
  KeyRound,
  LogOut,
  Moon,
  Palette,
  Send,
  Shield,
  Sun,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { auth } from '../lib/firebase';
import { LANGUAGE_LABELS, type Translations } from '../i18n/translations';
import type {
  ReportDoc,
  StatusVisibility,
  SupportedLang,
  SupportTicketDoc,
  ThemeMode,
  UserPrivate,
  UserPublic,
} from '../types/sowchat';
import {
  createSupportTicket,
  getMyReports,
  getMySupportTickets,
  updateUserPrivateSettings,
  updateUserPublicProfile,
} from '../services/firestoreService';
import {
  COUNTRIES,
  detectCountryFromPhone,
  findCountryByCode,
  findCountryByName,
  stripDialCode,
} from '../utils/countries';
import { compressImageToDataUrl } from '../utils/media';
import { formatMessageTime, normalizePhone } from '../utils/validation';
import {
  applyWallpaperToDocument,
  loadWallpaperPreference,
  saveWallpaperPreference,
  WALLPAPERS,
  type WallpaperId,
} from '../utils/wallpapers';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';
import { SowChatLogo } from './SowChatLogo';

type SettingsSection =
  | 'profile'
  | 'install'
  | 'privacy'
  | 'notifications'
  | 'wallpaper'
  | 'blocked'
  | 'reports'
  | 'help'
  | 'terms'
  | 'about';

interface SettingsViewProps {
  t: Translations;
  lang: SupportedLang;
  theme: ThemeMode;
  currentUser: UserPublic;
  privateInfo: UserPrivate | null;
  usersById: Record<string, UserPublic>;
  isAdmin: boolean;
  adminBadgeCount: number;
  initialSection?: SettingsSection;
  onChangeLang: (lang: SupportedLang) => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onProfileUpdated: () => void;
  onUnblock: (uid: string) => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  t,
  lang,
  theme,
  currentUser,
  privateInfo,
  usersById,
  isAdmin,
  adminBadgeCount,
  initialSection = 'profile',
  onChangeLang,
  onChangeTheme,
  onProfileUpdated,
  onUnblock,
  onOpenAdmin,
  onLogout,
}) => {
  const nameParts = currentUser.fullName.trim().split(/\s+/);
  const [section, setSection] = useState<SettingsSection>(initialSection);
  const [mobileShowDetail, setMobileShowDetail] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const [firstName, setFirstName] = useState(currentUser.firstName || nameParts[0] || '');
  const [lastName, setLastName] = useState(currentUser.lastName || nameParts.slice(1).join(' ') || '');
  const [birthDate, setBirthDate] = useState(privateInfo?.birthDate || '');
  const [bio, setBio] = useState(currentUser.bio || '');
  const initialPhone = privateInfo?.phone || currentUser.publicPhone || '';
  const initialCountry =
    findCountryByCode(currentUser.countryCode) ||
    findCountryByName(currentUser.country) ||
    detectCountryFromPhone(initialPhone) ||
    COUNTRIES[0];
  const [country, setCountry] = useState(initialCountry.name);
  const [phoneLocal, setPhoneLocal] = useState(() => stripDialCode(initialPhone, initialCountry.dial));
  const selectedCountry = findCountryByName(country) || initialCountry;
  const fullInternationalPhone = phoneLocal.trim() ? normalizePhone(selectedCountry.dial, phoneLocal) : '';
  const [phoneVisible, setPhoneVisible] = useState(currentUser.phoneVisible);
  const [photoUrl, setPhotoUrl] = useState(currentUser.photoUrl || '');

  const [showReadReceipts, setShowReadReceipts] = useState(privateInfo?.showReadReceipts ?? true);
  const [showOnlineStatus, setShowOnlineStatus] = useState(privateInfo?.showOnlineStatus ?? true);
  const [statusVisibility, setStatusVisibility] = useState<StatusVisibility>(privateInfo?.statusVisibility || 'everyone');
  const [notifMsg, setNotifMsg] = useState(privateInfo?.notificationsMessages ?? true);
  const [notifGrp, setNotifGrp] = useState(privateInfo?.notificationsGroups ?? true);
  const [notifCalls, setNotifCalls] = useState(privateInfo?.notificationsCalls ?? true);
  const [notifAnn, setNotifAnn] = useState(privateInfo?.notificationsAnnouncements ?? true);

  const [myReports, setMyReports] = useState<ReportDoc[]>([]);
  const [myTickets, setMyTickets] = useState<SupportTicketDoc[]>([]);
  const [helpSubject, setHelpSubject] = useState('');
  const [helpMessage, setHelpMessage] = useState('');
  const [sendingTicket, setSendingTicket] = useState(false);

  const [savedNotice, setSavedNotice] = useState('');
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [wallpaperId, setWallpaperId] = useState<WallpaperId>(() => loadWallpaperPreference(currentUser.uid).id);
  const [customWallpaperUrl, setCustomWallpaperUrl] = useState<string>(() => loadWallpaperPreference(currentUser.uid).customUrl);

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    if (section === 'reports') {
      void getMyReports(currentUser.uid).then(setMyReports).catch(() => setMyReports([]));
    }
    if (section === 'help') {
      void getMySupportTickets(currentUser.uid).then(setMyTickets).catch(() => setMyTickets([]));
    }
  }, [section, currentUser.uid]);

  const flashSaved = (msg: string) => {
    setSavedNotice(msg);
    setError('');
    window.setTimeout(() => setSavedNotice(''), 2800);
  };

  const handleAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const url = await compressImageToDataUrl(file, 320, 0.72);
      setPhotoUrl(url);
    } catch {
      setError('Image invalide.');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFirst = firstName.trim();
    const cleanLast = lastName.trim();
    const combined = `${cleanFirst} ${cleanLast}`.trim();
    if (combined.length < 2) {
      setError('Veuillez saisir votre prénom et votre nom.');
      return;
    }
    try {
      const countryObj = findCountryByName(country) || selectedCountry;
      const savedPhone = phoneLocal.trim() ? normalizePhone(countryObj.dial, phoneLocal).slice(0, 24) : '';
      await updateUserPublicProfile(currentUser.uid, {
        fullName: combined.slice(0, 80),
        firstName: cleanFirst.slice(0, 50),
        lastName: cleanLast.slice(0, 50),
        bio: bio.trim().slice(0, 240),
        country: countryObj.name,
        countryCode: countryObj.code,
        photoUrl,
        phoneVisible,
        publicPhone: phoneVisible ? savedPhone : '',
        language: lang,
        theme,
      });
      await updateUserPrivateSettings(currentUser.uid, {
        phone: savedPhone,
        birthDate: birthDate.trim().slice(0, 20),
      });
      onProfileUpdated();
      flashSaved('Profil mis à jour.');
    } catch {
      setError('Impossible d’enregistrer les modifications.');
    }
  };

  const handleSavePrivacy = async () => {
    const savedPhone = fullInternationalPhone || privateInfo?.phone || '';
    await updateUserPublicProfile(currentUser.uid, {
      phoneVisible,
      publicPhone: phoneVisible ? savedPhone.slice(0, 24) : '',
      presenceHidden: !showOnlineStatus,
      isOnline: showOnlineStatus,
    });
    await updateUserPrivateSettings(currentUser.uid, {
      showReadReceipts,
      showOnlineStatus,
      statusVisibility,
    });
    onProfileUpdated();
    flashSaved('Paramètres de confidentialité enregistrés.');
  };

  const handleSaveNotifications = async () => {
    await updateUserPrivateSettings(currentUser.uid, {
      notificationsMessages: notifMsg,
      notificationsGroups: notifGrp,
      notificationsCalls: notifCalls,
      notificationsAnnouncements: notifAnn,
    });
    flashSaved('Préférences de notifications enregistrées.');
  };

  const handlePasswordReset = async () => {
    if (!auth.currentUser?.email) {
      setError('Aucun e-mail associé à ce compte.');
      return;
    }
    await sendPasswordResetEmail(auth, auth.currentUser.email);
    flashSaved('E-mail de réinitialisation envoyé.');
  };

  const handleRequestDeletion = async () => {
    await updateUserPublicProfile(currentUser.uid, { deletionRequested: true });
    setConfirmDelete(false);
    onProfileUpdated();
    flashSaved('Demande de suppression transmise à l’administrateur.');
  };

  const handleSendHelp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!helpSubject.trim() || !helpMessage.trim()) return;
    setSendingTicket(true);
    setError('');
    try {
      await createSupportTicket({
        user: currentUser,
        subject: helpSubject,
        message: helpMessage,
      });
      setHelpSubject('');
      setHelpMessage('');
      const refreshed = await getMySupportTickets(currentUser.uid);
      setMyTickets(refreshed);
      flashSaved('Message envoyé au responsable SowChat.');
    } catch {
      setError('Impossible d’envoyer votre message pour le moment.');
    } finally {
      setSendingTicket(false);
    }
  };

  const handleSelectWallpaper = (id: WallpaperId) => {
    const nextUrl = id === 'custom' ? customWallpaperUrl : undefined;
    setWallpaperId(id);
    applyWallpaperToDocument(id, nextUrl);
    saveWallpaperPreference(currentUser.uid, id, id === 'custom' ? customWallpaperUrl : undefined);
    flashSaved('Fond d’écran appliqué.');
  };

  const handleUploadWallpaper = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await compressImageToDataUrl(file, 960, 0.72);
      setCustomWallpaperUrl(dataUrl);
      setWallpaperId('custom');
      applyWallpaperToDocument('custom', dataUrl);
      saveWallpaperPreference(currentUser.uid, 'custom', dataUrl);
      flashSaved('Votre photo a été définie comme fond d’écran.');
    } catch {
      setError('Impossible de charger cette image.');
    }
  };

  const handleRemoveCustomWallpaper = () => {
    setCustomWallpaperUrl('');
    setWallpaperId('default');
    applyWallpaperToDocument('default');
    saveWallpaperPreference(currentUser.uid, 'default', '');
    flashSaved('Fond d’écran réinitialisé.');
  };

  const navItems: { id: SettingsSection; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'profile', label: t.profile, icon: UserIcon },
    { id: 'install', label: 'Installer & Partager', icon: Download },
    { id: 'privacy', label: t.privacy, icon: Shield },
    { id: 'notifications', label: t.notifications, icon: Bell },
    { id: 'wallpaper', label: lang === 'en' ? 'Wallpapers' : lang === 'es' ? 'Fondos' : lang === 'pt' ? 'Fundos' : lang === 'ar' ? 'الخلفيات' : 'Fonds d’écran', icon: Palette },
    { id: 'blocked', label: t.blockedUsers, icon: Ban },
    { id: 'reports', label: t.reports, icon: Flag },
    { id: 'help', label: t.helpSupport, icon: HelpCircle },
    { id: 'terms', label: t.termsOfUse, icon: FileText },
    { id: 'about', label: t.aboutSowChat, icon: Info },
  ];

  const blockedList = privateInfo?.blockedUserIds || [];
  const activeNavItem = navItems.find((item) => item.id === section);

  return (
    <div
      ref={scrollRef}
      className={`h-full overflow-y-auto sow-app-bg lg:pb-8 ${
        mobileShowDetail ? 'p-0 pb-0 md:p-6 md:pb-8' : 'p-4 sm:p-6 pb-24'
      }`}
    >
      <div className={`max-w-4xl mx-auto ${mobileShowDetail ? 'space-y-0 md:space-y-5 h-full md:h-auto' : 'space-y-5'}`}>
        <div className={`flex-wrap items-center justify-between gap-3 ${mobileShowDetail ? 'hidden md:flex' : 'flex'}`}>
          <div>
            <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
              {t.settings}
            </h1>
            {isAdmin ? (
              <p className="text-xs font-semibold text-violet-700 dark:text-violet-300 mt-0.5">
                Administrateur principal · Alpha Bella Sow
              </p>
            ) : (
              <p className="text-xs font-medium text-indigo-700 dark:text-violet-300 mt-0.5">
                Administrateur : Alpha Bella Sow
              </p>
            )}
          </div>
          <div className="flex items-center gap-2">
            <select
              aria-label={t.language}
              value={lang}
              onChange={(e) => {
                const next = e.target.value as SupportedLang;
                onChangeLang(next);
                void updateUserPublicProfile(currentUser.uid, { language: next });
              }}
              className="px-3 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-indigo-200 dark:border-indigo-800 text-xs font-medium"
            >
              {(Object.keys(LANGUAGE_LABELS) as SupportedLang[]).map((c) => (
                <option key={c} value={c}>
                  {LANGUAGE_LABELS[c]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => {
                const next: ThemeMode = theme === 'light' ? 'dark' : 'light';
                onChangeTheme(next);
                void updateUserPublicProfile(currentUser.uid, { theme: next });
              }}
              className="px-3 py-2 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-indigo-200 dark:border-indigo-800 text-xs font-medium inline-flex items-center gap-1.5"
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
              {theme === 'light' ? t.darkTheme : t.lightTheme}
            </button>
          </div>
        </div>

        {/* Guaranteed visible Admin Access Banner (mobile + desktop) */}
        {isAdmin && (
          <button
            type="button"
            onClick={onOpenAdmin}
            className={`w-full p-4 rounded-2xl bg-gradient-to-r from-blue-900 via-indigo-800 to-violet-700 text-white shadow-lg items-center justify-between gap-4 text-start hover:opacity-95 transition-opacity ${
              mobileShowDetail ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                <Shield className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <p className="font-display font-bold text-sm sm:text-base truncate">
                  {t.openAdminSpace}
                </p>
                <p className="text-xs text-indigo-100 truncate">
                  Alpha Bella Sow · Nombre d’utilisateurs, support direct & alertes sécurité
                </p>
              </div>
            </div>
            {adminBadgeCount > 0 && (
              <span className="px-2.5 py-1 rounded-full bg-rose-500 text-white text-xs font-bold tabular-nums shrink-0">
                {adminBadgeCount}
              </span>
            )}
          </button>
        )}

        <div className={`grid grid-cols-1 md:grid-cols-12 gap-0 md:gap-6 ${mobileShowDetail ? 'min-h-full md:min-h-0' : ''}`}>
          <nav className={`md:col-span-4 space-y-1.5 md:space-y-1 ${mobileShowDetail ? 'hidden md:block' : 'block'}`}>
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setSection(item.id);
                    setMobileShowDetail(true);
                    setError('');
                    setSavedNotice('');
                    scrollRef.current?.scrollTo({ top: 0 });
                  }}
                  className={`w-full px-3.5 py-3 md:py-2.5 rounded-xl flex items-center justify-between gap-3 text-sm font-medium transition-colors text-start ${
                    active
                      ? 'bg-white/85 dark:bg-slate-900/75 text-slate-800 dark:text-slate-100 md:bg-gradient-to-r md:from-blue-800 md:to-violet-700 md:text-white md:shadow-sm'
                      : 'bg-white/55 dark:bg-slate-900/45 md:bg-transparent md:dark:bg-transparent text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-900/70'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate">{item.label}</span>
                  </span>
                  <ChevronRight className="w-4 h-4 shrink-0 text-slate-400 md:hidden" />
                </button>
              );
            })}
            <button
              type="button"
              onClick={onLogout}
              className="w-full px-3.5 py-3 md:py-2.5 rounded-xl flex items-center gap-3 text-sm font-medium text-red-700 dark:text-red-400 hover:bg-red-50/80 dark:hover:bg-red-950/30 text-start mt-4"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              {t.logout}
            </button>
          </nav>

          <div
            className={`md:col-span-8 bg-white/90 dark:bg-[#0f1730]/92 backdrop-blur-md border-0 md:border md:border-indigo-200/70 md:dark:border-indigo-800/60 md:rounded-3xl min-h-full md:min-h-0 p-4 sm:p-6 pb-24 md:pb-6 md:shadow-sm ${
              mobileShowDetail ? 'block animate-sow-in' : 'hidden md:block'
            }`}
          >
            {/* Mobile full-screen back header */}
            <div className="md:hidden sticky top-0 z-10 -mx-4 -mt-4 sm:-mx-6 sm:-mt-6 mb-4 px-3 py-3 bg-white/95 dark:bg-[#0f1730]/95 backdrop-blur-md border-b border-indigo-100 dark:border-indigo-900/60 flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setMobileShowDetail(false);
                  setError('');
                  setSavedNotice('');
                  scrollRef.current?.scrollTo({ top: 0 });
                }}
                aria-label="Retour"
                className="p-2 rounded-xl hover:bg-indigo-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 inline-flex items-center gap-1"
              >
                <ArrowLeft className="w-5 h-5" />
              </button>
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white truncate">
                {activeNavItem?.label || t.settings}
              </h2>
            </div>
            {savedNotice && (
              <p className="mb-4 text-xs text-blue-900 dark:text-blue-200 bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/50 rounded-xl px-3.5 py-2.5 inline-flex items-center gap-2 w-full">
                <Check className="w-4 h-4 shrink-0" /> {savedNotice}
              </p>
            )}
            {error && (
              <p className="mb-4 text-xs text-red-700 dark:text-red-300 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 rounded-xl px-3.5 py-2.5">
                {error}
              </p>
            )}

            {section === 'profile' && (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <div className="flex items-center gap-4 pb-3 border-b border-indigo-100 dark:border-slate-800">
                  <label className="relative cursor-pointer shrink-0">
                    <Avatar name={`${firstName} ${lastName}`.trim() || currentUser.fullName} src={photoUrl} size="xl" />
                    <span className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-gradient-to-r from-blue-800 to-violet-700 text-white flex items-center justify-center border-2 border-white dark:border-slate-900">
                      <Camera className="w-3.5 h-3.5" />
                    </span>
                    <input type="file" accept="image/*" onChange={handleAvatarChange} className="sr-only" />
                  </label>
                  <div className="min-w-0">
                    <p className="font-display font-bold text-lg truncate text-slate-900 dark:text-white">
                      {currentUser.fullName}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {currentUser.country || 'Membre SowChat'} · Cliquez sur la photo pour la modifier
                    </p>
                    {privateInfo?.email && (
                      <p className="text-[11px] text-slate-400 mt-0.5 truncate">{privateInfo.email} · Privé</p>
                    )}
                  </div>
                </div>
