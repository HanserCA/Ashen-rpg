import React, { useState } from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from './usePWAInstall';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ compact = false }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => void install()}
        className={
          compact
            ? 'inline-flex items-center gap-1.5 font-mono text-[11px] text-[#8CC4C2] hover:text-[#E6DFD3] transition-colors'
            : 'w-full py-2.5 px-4 flex items-center justify-center gap-2 font-mono text-xs border border-[#639C9A]/55 text-[#8CC4C2] bg-[#162223] hover:bg-[#1E3032] transition-colors'
        }
      >
        <Download className="w-3.5 h-3.5" aria-hidden="true" />
        <span>{compact ? 'Instalar app' : 'INSTALAR APLICACIÓN (OFFLINE)'}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className={
            compact
              ? 'inline-flex items-center gap-1.5 font-mono text-[11px] text-[#8CC4C2] hover:text-[#E6DFD3] transition-colors'
              : 'w-full py-2.5 px-4 flex items-center justify-center gap-2 font-mono text-xs border border-[#639C9A]/45 text-[#8CC4C2] bg-[#162223] hover:bg-[#1E3032] transition-colors'
          }
        >
          <Download className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{compact ? 'Instalar en iOS' : 'CÓMO INSTALAR EN IOS'}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ backgroundColor: 'rgba(10, 8, 13, 0.86)' }}
            role="dialog"
            aria-modal="true"
            aria-label="Instrucciones de instalación en iOS"
          >
            <div
              className="w-full max-w-sm p-6 border border-[#B09A69]/45 animate-modal-in"
              style={{ backgroundColor: 'rgba(20, 18, 25, 0.98)' }}
            >
              <h3 className="font-display font-bold text-base tracking-[0.12em] text-[#E6DFD3]">
                INSTALAR EN IPHONE / IPAD
              </h3>
              <ol className="mt-3 space-y-2 text-sm font-body text-[#C8C0B4] list-decimal list-inside">
                <li>Pulsa el botón <strong className="text-[#E6DFD3]">Compartir</strong> en la barra de Safari.</li>
                <li>Desplázate y elige <strong className="text-[#E6DFD3]">Añadir a pantalla de inicio</strong>.</li>
                <li>Ábrelo desde el icono para jugar a pantalla completa y sin conexión.</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full py-2.5 font-display text-xs tracking-[0.15em] text-[#100E13] bg-[#B09A69] hover:bg-[#D6C18B] font-semibold transition-colors"
              >
                ENTENDIDO
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
