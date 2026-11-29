import React, { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { MessageCircle, X, ExternalLink } from 'lucide-react';

export default function FloatingSocialWidget({ customCreator }) {
  const location = useLocation();
  const [showWhatsappModal, setShowWhatsappModal] = useState(false);

  // Default to Nicole Shayla official handles requested by user
  const telegramHandle = customCreator?.socials?.telegram || 'tshaylanikki';
  const instagramHandle = customCreator?.socials?.instagram || 'shaylancls0';
  const whatsappNumber = customCreator?.socials?.whatsapp || '';

  const cleanTelegram = telegramHandle.replace(/^@/, '').replace('https://t.me/', '');
  const cleanInstagram = instagramHandle.replace(/^@/, '').replace('https://instagram.com/', '');
  const cleanWhatsapp = whatsappNumber.replace(/[^0-9]/g, '');

  const handleWhatsappClick = (e) => {
    if (!cleanWhatsapp) {
      e.preventDefault();
      setShowWhatsappModal(true);
    }
  };

  return (
    <>
      {/* Floating Action Buttons - Bottom Right (as shown in user's screenshot) */}
      <aside aria-label="Direct creator messaging" className="fixed bottom-6 right-5 sm:right-6 z-40 flex flex-col items-center gap-2.5 sm:gap-3 select-none">
        
        {/* Instagram Circular Floating Button */}
        <a
          href={`https://instagram.com/${cleanInstagram}`}
          target="_blank"
          rel="noopener noreferrer"
          title={`Message Nicole on Instagram (@${cleanInstagram})`}
          className="group relative w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center shadow-xl shadow-pink-900/30 hover:scale-110 active:scale-95 transition-all duration-200 cursor-pointer text-white"
          style={{
            background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)'
          }}
        >
          {/* Instagram SVG Icon */}
          <svg className="w-6 h-6 sm:w-6.5 sm:h-6.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="2" width="20" height="20" rx="5" ry="5"></rect>
            <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"></path>
            <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"></line>
          </svg>
          {/* Hover Tooltip Label */}
          <span className="absolute right-14 bg-[#131722]/95 backdrop-blur-md text-white text-[11px] font-bold py-1 px-2.5 rounded-xl border border-white/10 shadow-lg pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
            Instagram: @{cleanInstagram}
          </span>
        </a>

        {/* Telegram Circular Floating Button (Blue as in user screenshot) */}
        <a
          href={`https://t.me/${cleanTelegram}`}
          target="_blank"
          rel="noopener noreferrer"
          title={`Message Nicole on Telegram (@${cleanTelegram})`}
          className="group relative w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center bg-[#0088cc] hover:bg-[#0099e6] shadow-xl shadow-cyan-900/30 hover:scale-110 active:scale-95 transition-all duration-200 cursor-pointer text-white"
        >
          {/* Telegram Airplane SVG Icon */}
          <svg className="w-6 h-6 sm:w-6.5 sm:h-6.5 -translate-x-0.5 translate-y-0.5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69a.2.2 0 00-.05-.18c-.06-.05-.14-.03-.21-.02-.09.02-1.49.95-4.22 2.79-.4.27-.76.41-1.08.4-.36-.01-1.04-.2-1.55-.37-.63-.2-1.12-.31-1.08-.66.02-.18.27-.36.74-.55 2.92-1.27 4.86-2.11 5.83-2.51 2.78-1.16 3.35-1.36 3.73-1.36.08 0 .27.02.39.12.1.08.13.19.14.27-.01.06.01.24 0 .37z" />
          </svg>
          {/* Hover Tooltip Label */}
          <span className="absolute right-14 bg-[#131722]/95 backdrop-blur-md text-white text-[11px] font-bold py-1 px-2.5 rounded-xl border border-white/10 shadow-lg pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
            Telegram: @{cleanTelegram}
          </span>
        </a>

        {/* WhatsApp Circular Floating Button (Green as in user screenshot) */}
        <a
          href={cleanWhatsapp ? `https://wa.me/${cleanWhatsapp}` : '#'}
          onClick={handleWhatsappClick}
          target={cleanWhatsapp ? "_blank" : undefined}
          rel={cleanWhatsapp ? "noopener noreferrer" : undefined}
          title="Message on WhatsApp"
          className="group relative w-12 h-12 sm:w-13 sm:h-13 rounded-full flex items-center justify-center bg-[#25D366] hover:bg-[#22bf5b] shadow-xl shadow-emerald-900/40 hover:scale-110 active:scale-95 transition-all duration-200 cursor-pointer text-white"
        >
          {/* WhatsApp Phone Receiver Bubble SVG Icon */}
          <svg className="w-6 h-6 sm:w-6.5 sm:h-6.5" viewBox="0 0 24 24" fill="currentColor">
            <path d="M12.04 2c-5.46 0-9.91 4.45-9.91 9.91 0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0012.04 2m.01 1.67c4.54 0 8.24 3.7 8.24 8.24 0 2.2-.86 4.27-2.42 5.82a8.17 8.17 0 01-5.82 2.41c-1.49 0-2.96-.39-4.25-1.13l-.3-.18-3.12.82.83-3.04-.2-.31c-.81-1.33-1.25-2.88-1.25-4.49 0-4.54 3.7-8.24 8.24-8.24m4.52 11.59c-.25-.13-1.47-.72-1.7-.81-.23-.08-.39-.13-.56.13-.17.25-.64.81-.79.97-.14.17-.29.19-.54.06-.25-.13-1.06-.39-2.02-1.24-.75-.67-1.25-1.49-1.4-1.74-.15-.25-.02-.39.11-.51.11-.11.25-.29.37-.43.13-.15.17-.25.25-.42.08-.17.04-.31-.02-.44-.06-.13-.56-1.34-.76-1.84-.2-.48-.4-.42-.56-.43h-.47c-.17 0-.44.06-.67.31-.23.25-.88.86-.88 2.1 0 1.24.9 2.44 1.03 2.61.13.17 1.77 2.7 4.29 3.79.6.26 1.07.41 1.43.53.6.19 1.15.16 1.58.1.48-.07 1.47-.6 1.68-1.18.21-.58.21-1.07.15-1.18-.06-.11-.23-.17-.48-.29z" />
          </svg>
          {/* Hover Tooltip Label */}
          <span className="absolute right-14 bg-[#131722]/95 backdrop-blur-md text-white text-[11px] font-bold py-1 px-2.5 rounded-xl border border-white/10 shadow-lg pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
            {cleanWhatsapp ? `WhatsApp: +${cleanWhatsapp}` : 'WhatsApp (Direct Link)'}
          </span>
        </a>

      </aside>

      {/* WhatsApp Helper Modal (When number not yet configured) */}
      {showWhatsappModal && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-[#131722] border border-[#2b354e] rounded-3xl max-w-sm w-full p-6 shadow-2xl relative animate-in fade-in zoom-in duration-150">
            <button
              onClick={() => setShowWhatsappModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white p-1 rounded-xl hover:bg-[#1f2638] transition cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-12 h-12 rounded-2xl bg-[#25D366]/20 border border-[#25D366]/30 flex items-center justify-center mb-4 text-[#25D366]">
              <MessageCircle className="w-6 h-6" />
            </div>

            <h4 className="text-base font-black text-white mb-1.5">WhatsApp Direct Chat</h4>
            <p className="text-xs text-gray-300 leading-relaxed mb-4">
              Nicole is currently setting up her dedicated official WhatsApp business line! In the meantime, you can message her instantly on <strong className="text-cyan-400">Telegram</strong> or <strong className="text-pink-400">Instagram</strong> for instant replies, custom requests, and CashApp / Crypto details:
            </p>

            <div className="space-y-2">
              <a
                href={`https://t.me/${cleanTelegram}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShowWhatsappModal(false)}
                className="w-full py-2.5 px-4 rounded-xl bg-[#0088cc] hover:bg-[#0099e6] text-white font-bold text-xs flex items-center justify-between transition shadow-md"
              >
                <span className="flex items-center gap-2">
                  <span>✈️ Chat on Telegram</span>
                </span>
                <span className="text-[11px] opacity-80">@{cleanTelegram}</span>
              </a>

              <a
                href={`https://instagram.com/${cleanInstagram}`}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setShowWhatsappModal(false)}
                className="w-full py-2.5 px-4 rounded-xl text-white font-bold text-xs flex items-center justify-between transition shadow-md"
                style={{
                  background: 'linear-gradient(45deg, #f09433 0%, #e6683c 25%, #dc2743 50%, #cc2366 75%, #bc1888 100%)'
                }}
              >
                <span className="flex items-center gap-2">
                  <span>📸 Chat on Instagram</span>
                </span>
                <span className="text-[11px] opacity-80">@{cleanInstagram}</span>
              </a>
            </div>

            <button
              onClick={() => setShowWhatsappModal(false)}
              className="w-full mt-3 py-2 bg-[#1b2336] hover:bg-[#25304a] text-gray-400 text-xs font-semibold rounded-xl transition cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </>
  );
}
