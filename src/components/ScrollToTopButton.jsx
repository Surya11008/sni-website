import { useState, useEffect } from 'react';
import { ArrowUp, Plus, Minus } from 'lucide-react';

export default function ScrollToTopButton() {
  const [isVisible, setIsVisible] = useState(false);
  const [isArticlePage, setIsArticlePage] = useState(false);

  useEffect(() => {
    const checkArticle = () => {
      setIsArticlePage(Boolean(document.querySelector('[data-sni-article-body="true"]')));
    };

    const handleScroll = () => {
      checkArticle();
      if (window.scrollY > 250) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    checkArticle();
    const observer = new MutationObserver(checkArticle);
    observer.observe(document.body, { childList: true, subtree: true });

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
      observer.disconnect();
    };
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  const triggerZoom = (dir) => {
    const isPhone = typeof window !== 'undefined' && window.innerWidth <= 768;
    const step = isPhone ? 0.05 : 0.1;
    window.dispatchEvent(new CustomEvent('sni-text-zoom-delta', { detail: dir * step }));
  };

  if (!isVisible && !isArticlePage) return null;

  return (
    <div className="fixed bottom-20 right-4 xl:bottom-6 xl:right-6 z-30 flex flex-col items-center gap-2">
      {/* + Text Zoom In */}
      {isArticlePage && (
        <button
          type="button"
          onClick={() => triggerZoom(1)}
          className="w-11 h-11 rounded-full bg-white/95 hover:bg-[#0F294A] text-[#0F294A] hover:text-white border border-slate-200 hover:border-[#0F294A] shadow-lg backdrop-blur-md transition-all duration-200 hover:scale-110 cursor-pointer flex items-center justify-center"
          title="Increase text size (+)"
          aria-label="Increase text size"
        >
          <Plus className="w-5 h-5 stroke-[2.5]" />
        </button>
      )}

      {/* - Text Zoom Out */}
      {isArticlePage && (
        <button
          type="button"
          onClick={() => triggerZoom(-1)}
          className="w-11 h-11 rounded-full bg-white/95 hover:bg-[#0F294A] text-[#0F294A] hover:text-white border border-slate-200 hover:border-[#0F294A] shadow-lg backdrop-blur-md transition-all duration-200 hover:scale-110 cursor-pointer flex items-center justify-center"
          title="Decrease text size (-)"
          aria-label="Decrease text size"
        >
          <Minus className="w-5 h-5 stroke-[2.5]" />
        </button>
      )}

      {/* Scroll to top Arrow */}
      {isVisible && (
        <button
          type="button"
          onClick={scrollToTop}
          className="w-11 h-11 rounded-full bg-white/95 hover:bg-[#0F294A] text-[#0F294A] hover:text-white border border-slate-200 hover:border-[#0F294A] shadow-lg backdrop-blur-md transition-all duration-200 hover:scale-110 cursor-pointer flex items-center justify-center animate-in fade-in zoom-in-75 duration-200"
          title="Scroll to top"
          aria-label="Scroll to top"
        >
          <ArrowUp className="w-5 h-5 stroke-[2.5]" />
        </button>
      )}
    </div>
  );
}
