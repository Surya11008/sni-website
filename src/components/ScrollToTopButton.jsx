import { useState, useEffect } from 'react';
import { ArrowUp } from 'lucide-react';

export default function ScrollToTopButton() {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      if (window.scrollY > 250) {
        setIsVisible(true);
      } else {
        setIsVisible(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  if (!isVisible) return null;

  return (
    <button
      onClick={scrollToTop}
      className="fixed bottom-20 right-4 xl:bottom-6 xl:right-6 z-30 p-3 rounded-full bg-white/95 hover:bg-[#0F294A] text-[#0F294A] hover:text-white border border-slate-200 hover:border-[#0F294A] shadow-lg backdrop-blur-md transition-all duration-300 hover:scale-110 cursor-pointer flex items-center justify-center animate-in fade-in zoom-in-75 duration-200"
      title="Scroll to top"
      aria-label="Scroll to top"
    >
      <ArrowUp className="w-5 h-5 stroke-[2.5]" />
    </button>
  );
}
