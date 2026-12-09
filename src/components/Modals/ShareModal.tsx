import React, { useState } from 'react';
import { X, Globe, Copy, Check, Users, Lock, Link as LinkIcon } from 'lucide-react';
import { useNotion } from '../../context/NotionContext';

export const ShareModal: React.FC = () => {
  const { isShareOpen, setIsShareOpen, activePage } = useNotion();
  const [copied, setCopied] = useState(false);
  const [shareToWeb, setShareToWeb] = useState(false);

  if (!isShareOpen || !activePage) return null;

  const pageUrl = window.location.href;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(pageUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40 backdrop-blur-xs" onClick={() => setIsShareOpen(false)} />
      <div className="relative w-full max-w-md bg-white dark:bg-[#202020] border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-2xl p-5 z-10 animate-in fade-in zoom-in-95 duration-150 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-neutral-100 dark:border-neutral-800">
          <div className="flex items-center gap-2">
            <span className="text-base">{activePage.icon}</span>
            <span className="font-semibold text-neutral-800 dark:text-neutral-200 truncate">
              Share "{activePage.title || 'Untitled'}"
            </span>
          </div>
          <button
            onClick={() => setIsShareOpen(false)}
            className="p-1 rounded-md text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Share to Web Toggle (Notion Signature Feature) */}
        <div className="py-4 space-y-4">
          <div className="flex items-start justify-between">
            <div className="flex gap-2.5">
              <Globe className="w-4 h-4 text-neutral-500 mt-0.5" />
              <div>
                <div className="font-medium text-neutral-800 dark:text-neutral-200">
                  Share to Web
                </div>
                <div className="text-[11px] text-neutral-400">
                  Publish and share this page link with anyone
                </div>
              </div>
            </div>
            <button
              onClick={() => setShareToWeb(!shareToWeb)}
              className={`w-10 h-5 flex items-center rounded-full p-0.5 cursor-pointer transition-colors ${
                shareToWeb ? 'bg-blue-600 justify-end' : 'bg-neutral-300 dark:bg-neutral-700 justify-start'
              }`}
            >
              <div className="w-4 h-4 rounded-full bg-white shadow-xs" />
            </button>
          </div>

          {/* Quick Copy Link Box */}
          <div className="flex items-center gap-2 p-2 rounded-lg bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700">
            <LinkIcon className="w-4 h-4 text-neutral-400 shrink-0" />
            <input
              type="text"
              readOnly
              value={pageUrl}
              className="bg-transparent text-neutral-600 dark:text-neutral-300 text-xs w-full outline-hidden truncate"
            />
            <button
              onClick={handleCopyLink}
              className="px-2.5 py-1 bg-neutral-900 hover:bg-neutral-800 dark:bg-neutral-100 dark:hover:bg-neutral-200 text-white dark:text-neutral-900 rounded font-medium shrink-0 flex items-center gap-1 transition-colors"
            >
              {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
              <span>{copied ? 'Copied' : 'Copy'}</span>
            </button>
          </div>

          {/* Permissions / Collaboration Info */}
          <div className="pt-2 border-t border-neutral-100 dark:border-neutral-800 space-y-2">
            <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-400">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4" />
                <span>Workspace Access</span>
              </div>
              <span className="font-medium text-neutral-800 dark:text-neutral-200">Full Access</span>
            </div>

            <div className="flex items-center justify-between text-neutral-600 dark:text-neutral-400">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4" />
                <span>Editing Permissions</span>
              </div>
              <span className="font-medium text-neutral-800 dark:text-neutral-200">Can Edit</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
