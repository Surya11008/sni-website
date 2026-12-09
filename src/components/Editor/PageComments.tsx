import React, { useEffect, useRef, useState } from 'react';
import { MessageSquare, Send, Trash2 } from 'lucide-react';
import type { Page, PageComment } from '../../types/notion';
import { useNotion } from '../../context/NotionContext';

interface PageCommentsProps {
  page: Page;
}

export const PageComments: React.FC<PageCommentsProps> = ({ page }) => {
  const { updatePage, settings } = useNotion();
  const [isOpen, setIsOpen] = useState(false);
  const [commentText, setCommentText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const handleOpenComment = (event: Event) => {
      const customEvent = event as CustomEvent<{ quote?: string }>;
      setIsOpen(true);
      const quote = customEvent.detail?.quote?.trim();
      if (quote) {
        const cleanQuote = quote.length > 140 ? `${quote.slice(0, 140)}...` : quote;
        setCommentText((prev) =>
          prev.trim() ? prev : `"${cleanQuote}" — `
        );
      }
      requestAnimationFrame(() => {
        inputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        inputRef.current?.focus();
      });
    };

    window.addEventListener('sni:open-comment', handleOpenComment);
    return () => window.removeEventListener('sni:open-comment', handleOpenComment);
  }, []);

  const comments: PageComment[] = page.comments || [];

  const handleAddComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentText.trim()) return;

    const newComment: PageComment = {
      id: `comment-${Date.now()}`,
      author: settings.name || 'User',
      content: commentText.trim(),
      createdAt: Date.now(),
    };

    updatePage(page.id, { comments: [...comments, newComment] });
    setCommentText('');
  };

  const handleDeleteComment = (id: string) => {
    updatePage(page.id, {
      comments: comments.filter((c) => c.id !== id),
    });
  };

  const isFullWidth = page.fullWidth !== undefined ? page.fullWidth : settings.fullWidth;

  return (
    <div
      className={`mx-auto px-6 sm:px-16 transition-all mb-4 ${
        isFullWidth ? 'max-w-full' : 'max-w-4xl'
      }`}
    >
      {/* Toggle button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-1.5 text-xs text-neutral-400 hover:text-neutral-700 dark:hover:text-neutral-200 transition-colors select-none"
      >
        <MessageSquare className="w-3.5 h-3.5" />
        <span>
          {comments.length > 0
            ? `${comments.length} comment${comments.length > 1 ? 's' : ''}`
            : 'Add a comment'}
        </span>
      </button>

      {/* Expanded Comments Thread */}
      {isOpen && (
        <div className="mt-3 p-3.5 rounded-xl border border-neutral-200 dark:border-neutral-800 bg-neutral-50/60 dark:bg-neutral-900/60 text-xs animate-in fade-in duration-100">
          {/* Comments List */}
          {comments.length > 0 ? (
            <div className="space-y-3 mb-3">
              {comments.map((comment) => (
                <div key={comment.id} className="group flex items-start gap-2.5">
                  <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-blue-500 to-indigo-600 text-white font-bold flex items-center justify-center text-[10px] shrink-0">
                    {comment.author.charAt(0).toUpperCase()}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-neutral-800 dark:text-neutral-200">
                          {comment.author}
                        </span>
                        <span className="text-[10px] text-neutral-400">
                          {new Date(comment.createdAt).toLocaleTimeString([], {
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      </div>
                      <button
                        onClick={() => handleDeleteComment(comment.id)}
                        className="opacity-0 group-hover:opacity-100 p-0.5 text-neutral-400 hover:text-red-500 transition-opacity"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <p className="mt-0.5 text-neutral-700 dark:text-neutral-300 leading-relaxed">
                      {comment.content}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-[11px] text-neutral-400 mb-2 italic">
              No comments yet. Start the conversation!
            </div>
          )}

          {/* New Comment Input */}
          <form onSubmit={handleAddComment} className="flex gap-2">
            <input
              ref={inputRef}
              type="text"
              placeholder="Add a comment or thought..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              className="flex-1 px-3 py-1.5 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-800 text-neutral-800 dark:text-neutral-100 text-xs outline-hidden focus:ring-1 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={!commentText.trim()}
              className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white rounded-lg text-xs font-semibold flex items-center gap-1 transition-colors"
            >
              <Send className="w-3 h-3" />
              <span>Post</span>
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
