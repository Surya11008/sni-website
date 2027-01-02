import { useEffect, useState } from 'react';
import PrintDownloadModal from './PrintDownloadModal';

const EVENT_NAME = 'sni-open-print-download';

/**
 * Trigger the global Worship-style Print & Download modal from anywhere in the app.
 */
// eslint-disable-next-line react-refresh/only-export-components
export function openPrintDownloadModal(item) {
  if (typeof window === 'undefined' || !item) return;
  window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: item }));
}

export default function GlobalPrintDownloadModal() {
  const [item, setItem] = useState(null);

  useEffect(() => {
    const onOpen = (ev) => {
      if (ev?.detail) setItem(ev.detail);
    };
    window.addEventListener(EVENT_NAME, onOpen);
    return () => window.removeEventListener(EVENT_NAME, onOpen);
  }, []);

  return (
    <PrintDownloadModal
      open={Boolean(item)}
      item={item}
      onClose={() => setItem(null)}
    />
  );
}
