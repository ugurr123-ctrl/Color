import { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, AudioLines, Moon, Paintbrush } from 'lucide-react';
import { getWorldById } from '../data/worldsData';
import { useTranslation } from '../i18n/I18nContext';
import { welcomeCopy } from '../i18n/welcomeCopy';
import { mirrorKeyToNativePreferences } from '../native/nativeStorage';

export const INTRO_KEY = 'colorlune.welcome.v1';

export function needsColorluneWelcome() {
  try { return localStorage.getItem(INTRO_KEY) !== 'seen'; } catch { return false; }
}

export function markColorluneWelcomeSeen() {
  try {
    localStorage.setItem(INTRO_KEY, 'seen');
    void mirrorKeyToNativePreferences(INTRO_KEY, 'seen');
  } catch { /* Storage restrictions should never block entry. */ }
}

const slides = [
  { image: getWorldById('cozy-village').dioramaImage, icon: Moon, tint: '#E9E2F6', label: 'nav.world' },
  { image: '/classic-packs/thumbs/classic-cozy-sunlit-bakery.png', icon: Paintbrush, tint: '#F4E6D8', label: 'categories.title' },
  { image: '/living-packs/thumbs/living-cozy-candlelit-reading.png', icon: AudioLines, tint: '#E8E7F1', label: 'relax.title' },
] as const;

export function ColorluneWelcome({ onClose }: { onClose: (openWorld?: boolean) => void }) {
  const { t, language } = useTranslation();
  const [page, setPage] = useState(0);
  const ref = useRef<HTMLDialogElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const copy = welcomeCopy[language];
  const slide = slides[page];
  const Icon = slide.icon;
  const last = page === slides.length - 1;

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => { dialog?.close(); };
  }, []);
  useEffect(() => { title.current?.focus({ preventScroll: true }); }, [page]);

  return (
    <dialog ref={ref} aria-labelledby="colorlune-intro-title" aria-describedby="colorlune-intro-copy"
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      className="m-auto h-[100dvh] max-h-none w-full max-w-none overflow-y-auto bg-[#faf6ef] text-[#312b39] backdrop:bg-[#261d32]/55 sm:h-auto sm:max-h-[92dvh] sm:max-w-[480px] sm:rounded-[32px] sm:shadow-2xl">
      <div className="mx-auto flex min-h-full max-w-[480px] flex-col px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[max(0.75rem,env(safe-area-inset-top))] sm:px-6">
        <header className="flex min-h-14 items-center justify-between">
          <span className="inline-flex items-center gap-2 font-display text-lg font-bold"><Moon aria-hidden size={18} className="text-[#8563a4]" />Colorlune</span>
          <button type="button" onClick={() => onClose()} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-[#65576c] hover:bg-[#eee6f3]">{copy[0]}</button>
        </header>
        <div key={page} className="relative mx-auto mt-1 aspect-square w-full max-w-[min(100%,47dvh)] overflow-hidden rounded-[27px] border border-white/80 shadow-cozy" style={{ background: slide.tint }}>
          {slide.image && <img src={slide.image} alt="" className="h-full w-full object-cover object-center" />}
          <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-[#261d32]/40 via-transparent to-transparent" />
          <span className="absolute bottom-3 start-3 inline-flex items-center gap-1.5 rounded-full bg-[#fff9ef] px-3 py-2 text-xs font-bold text-[#5d3e73]"><Icon size={15} aria-hidden />{t(slide.label)}</span>
        </div>
        <div className="mx-auto flex w-full max-w-[390px] flex-1 flex-col justify-start pb-4 pt-[clamp(1rem,4dvh,2rem)] text-center">
          <p aria-hidden="true" className="text-xs font-semibold tabular-nums tracking-[0.18em] text-[#745590]">0{page + 1} / 0{slides.length}</p>
          <h1 tabIndex={-1} ref={title} id="colorlune-intro-title" className="mt-2 font-display text-[clamp(1.5rem,5.7vw,2.2rem)] font-bold leading-[1.12] text-[#3d2e48] outline-none">{copy[3 + page * 2]}</h1>
          <p id="colorlune-intro-copy" className="mx-auto mt-2 max-w-[32ch] text-sm leading-relaxed text-[#635969]">{copy[4 + page * 2]}</p>
        </div>
        <footer className="flex items-center gap-2 pb-1">
          {page > 0 && <button type="button" aria-label={t('studio.back')} onClick={() => setPage(page - 1)} className="grid min-h-12 min-w-12 place-items-center rounded-2xl border border-[#dacee0] bg-white/65 text-[#6a4e83]"><ArrowLeft className="rtl-flip" aria-hidden size={20} /></button>}
          <button type="button" onClick={() => last ? onClose(true) : setPage(page + 1)} className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-2xl bg-[#694687] px-4 text-sm font-bold text-white shadow-cozy-sm hover:bg-[#583875]">
            {last ? copy[2] : copy[1]} <ArrowRight className="rtl-flip" aria-hidden size={17} />
          </button>
        </footer>
      </div>
    </dialog>
  );
}
