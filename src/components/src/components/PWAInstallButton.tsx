import React, { useState } from 'react';
import { Check, Copy, Download, Share2, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { buildWhatsAppShareUrl, getShareableAppUrl } from '../utils/installAndCallHelpers';

interface PWAInstallButtonProps {
  variant?: 'compact' | 'card';
  senderName?: string;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({
  variant = 'compact',
  senderName,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== 'undefined' ? getShareableAppUrl(window.location.href) : '';
  const whatsappUrl = buildWhatsAppShareUrl(shareUrl, senderName);

  const handleInstallClick = async () => {
    if (isInstallable) {
      const accepted = await install();
      if (!accepted) {
        setShowGuide(true);
      }
      return;
    }
    setShowGuide(true);
  };

  const handleCopyLink = async () => {
    if (!shareUrl || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2400);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleNativeShare = async () => {
    if (typeof navigator !== 'undefined' && navigator.share && shareUrl) {
      try {
        await navigator.share({
          title: 'SowChat — Messagerie Internationale',
          text: 'Installez SowChat sur Android ou iPhone pour discuter et appeler en audio/vidéo :',
          url: shareUrl,
        });
        return;
      } catch {
        // User cancelled or share unsupported
      }
    }
    setShowGuide(true);
  };

  const guideModal = showGuide && (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
      onClick={() => setShowGuide(false)}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-white dark:bg-[#0f1730] border border-indigo-200 dark:border-indigo-800 p-6 shadow-2xl space-y-4 text-left animate-sow-in"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-800 to-violet-700 text-white flex items-center justify-center shrink-0">
              <Smartphone className="w-5 h-5" />
            </span>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Installer SowChat sur téléphone
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Compatible Android et iPhone (iOS)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide(false)}
            aria-label="Fermer"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-xs text-slate-700 dark:text-slate-200">
          <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-slate-800/70 border border-indigo-200/70 dark:border-slate-700/70 space-y-1.5">
            <p className="font-bold text-blue-900 dark:text-violet-300">
              Sur iPhone / iPad (Safari) :
            </p>
            <p>1. Ouvrez le lien SowChat dans <strong>Safari</strong>.</p>
            <p>2. Appuyez sur le bouton <strong>Partager</strong> (carré avec flèche vers le haut) en bas.</p>
            <p>3. Faites défiler et touchez <strong>Sur l’écran d’accueil</strong> puis <strong>Ajouter</strong>.</p>
          </div>

          <div className="p-3.5 rounded-2xl bg-indigo-50/70 dark:bg-slate-800/70 border border-indigo-200/70 dark:border-slate-700/70 space-y-1.5">
            <p className="font-bold text-blue-900 dark:text-violet-300">
              Sur Android (Chrome) :
            </p>
            <p>1. Ouvrez SowChat dans <strong>Chrome</strong>.</p>
            <p>2. Appuyez sur <strong>Installer l’application</strong> (ou le menu ⋮ → <strong>Ajouter à l’écran d’accueil</strong>).</p>
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-w-[160px] py-2.5 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center justify-center gap-2"
          >
            <Share2 className="w-3.5 h-3.5" />
            Partager sur WhatsApp
          </a>
          <button
            type="button"
            onClick={() => void handleCopyLink()}
            className="py-2.5 px-3.5 rounded-xl border border-indigo-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center justify-center gap-1.5"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copié' : 'Copier le lien'}
          </button>
        </div>
      </div>
    </div>
  );

  if (variant === 'card') {
    return (
      <>
        <div className="space-y-4">
          <div className="p-4 rounded-2xl bg-gradient-to-br from-blue-900/10 via-indigo-500/10 to-violet-600/10 border border-indigo-200/80 dark:border-indigo-800/60 space-y-3">
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-blue-800 to-violet-700 text-white flex items-center justify-center shrink-0 shadow-sm">
                <Smartphone className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                  Installer & Partager SowChat
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                  Installez SowChat directement sur Android ou iPhone sans boutique d’applications, puis partagez le lien sur WhatsApp à vos proches (même à l’étranger).
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5 pt-1">
              {!isInstalled && (
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-blue-800 to-violet-700 hover:from-blue-700 hover:to-violet-600 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm"
                >
                  <Download className="w-4 h-4" />
                  {isInstallable
                    ? 'Installer l’application'
                    : isIOS
                      ? 'Installer sur iPhone'
                      : 'Installer sur téléphone'}
                </button>
              )}

              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold inline-flex items-center gap-2 shadow-sm"
              >
                <Share2 className="w-4 h-4" />
                Partager sur WhatsApp
              </a>

              <button
                type="button"
                onClick={() => void handleCopyLink()}
                className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Lien copié' : 'Copier le lien'}
              </button>

              {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="px-3.5 py-2.5 rounded-xl bg-white dark:bg-slate-900 border border-indigo-200 dark:border-slate-700 text-xs font-semibold text-slate-800 dark:text-slate-100 inline-flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  Plus d’options
                </button>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-slate-800/60 border border-indigo-200/70 dark:border-slate-700/60 space-y-1.5 text-slate-700 dark:text-slate-200">
              <p className="font-bold text-blue-900 dark:text-violet-300">Installation iPhone (iOS)</p>
              <p>Ouvrez le lien partagé dans <strong>Safari</strong>, touchez <strong>Partager</strong> puis <strong>Sur l’écran d’accueil</strong>.</p>
            </div>
            <div className="p-3.5 rounded-2xl bg-indigo-50/60 dark:bg-slate-800/60 border border-indigo-200/70 dark:border-slate-700/60 space-y-1.5 text-slate-700 dark:text-slate-200">
              <p className="font-bold text-blue-900 dark:text-violet-300">Installation Android</p>
              <p>Ouvrez le lien dans <strong>Chrome</strong> puis touchez <strong>Installer l’application</strong> ou <strong>Ajouter à l’écran d’accueil</strong>.</p>
            </div>
          </div>
        </div>
        {guideModal}
      </>
    );
  }

  // Compact header/hero button (auto-hides install button if already standalone, still allows guide/share if requested)
  if (isInstalled) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={() => void handleInstallClick()}
        className="px-4 py-2.5 rounded-xl border border-indigo-200 dark:border-indigo-700 bg-white/90 dark:bg-slate-900/90 hover:border-blue-700 dark:hover:border-violet-400 text-slate-900 dark:text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap shadow-sm transition-colors"
      >
        <Download className="w-4 h-4 text-blue-700 dark:text-violet-400" />
        <span>{isInstallable ? 'Installer SowChat' : isIOS ? 'Installer (iPhone)' : 'Installer l’app'}</span>
      </button>
      {guideModal}
    </>
  );
};
