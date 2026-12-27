import React, { useEffect, useState } from 'react';
import { WifiOff } from 'lucide-react';

export const OfflineIndicator: React.FC = () => {
  const [isOnline, setIsOnline] = useState(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  if (isOnline) return null;

  return (
    <div
      className="fixed bottom-3 left-1/2 -translate-x-1/2 z-50 pointer-events-none flex items-center gap-1.5 px-3 py-1 border border-[#B09A69]/45 font-mono text-[10px] tracking-[0.14em] text-[#D6C18B] uppercase shadow-[0_4px_14px_rgba(0,0,0,0.75)]"
      style={{ backgroundColor: 'rgba(16, 14, 19, 0.92)' }}
      role="status"
      aria-live="polite"
    >
      <WifiOff className="w-3 h-3 text-[#C66B38]" aria-hidden="true" />
      <span>Modo sin conexión</span>
    </div>
  );
};
