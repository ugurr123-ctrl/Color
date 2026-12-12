import { CheckCircle2, Play } from 'lucide-react';
import { useTranslation } from '../i18n/I18nContext';
import type { LanguageCode } from '../types';

const COPY: Record<LanguageCode, [string, string, string, string, string]> = {
  en: ['24 hours without ads', 'Watch 2 ads', 'Watch the second ad', 'Ad-free until', 'No ad available right now. Try again later.'],
  tr: ['24 saat reklamsız boya', '2 reklam izle', 'İkinci reklamı izle', 'Reklamsız kullanım bitişi', 'Şu an reklam yok. Daha sonra tekrar dene.'],
  de: ['24 Stunden ohne Werbung', '2 Anzeigen ansehen', 'Zweite Anzeige ansehen', 'Werbefrei bis', 'Gerade keine Anzeige verfügbar. Versuch es später.'],
  fr: ['24 heures sans publicité', 'Regarder 2 pubs', 'Regarder la deuxième pub', 'Sans publicité jusqu’au', 'Aucune publicité disponible. Réessaie plus tard.'],
  es: ['24 horas sin anuncios', 'Ver 2 anuncios', 'Ver el segundo anuncio', 'Sin anuncios hasta', 'No hay anuncios ahora. Inténtalo más tarde.'],
  'pt-BR': ['24 horas sem anúncios', 'Assistir a 2 anúncios', 'Assistir ao segundo anúncio', 'Sem anúncios até', 'Nenhum anúncio disponível agora. Tente mais tarde.'],
  it: ['24 ore senza pubblicità', 'Guarda 2 annunci', 'Guarda il secondo annuncio', 'Senza pubblicità fino a', 'Nessun annuncio disponibile. Riprova più tardi.'],
  ru: ['24 часа без рекламы', 'Посмотреть 2 рекламы', 'Посмотреть вторую рекламу', 'Без рекламы до', 'Сейчас рекламы нет. Попробуйте позже.'],
  ar: ['٢٤ ساعة بلا إعلانات', 'شاهد إعلانين', 'شاهد الإعلان الثاني', 'بلا إعلانات حتى', 'لا يوجد إعلان متاح الآن. حاول لاحقًا.'],
  ja: ['24時間広告なし', '広告を2本見る', '2本目の広告を見る', '広告なしの終了時刻', '現在広告がありません。しばらくしてからお試しください。'],
  ko: ['24시간 광고 없이', '광고 2개 보기', '두 번째 광고 보기', '광고 없는 이용 종료', '지금은 광고가 없습니다. 나중에 다시 시도하세요.'],
  'zh-CN': ['24 小时无广告', '观看 2 条广告', '观看第二条广告', '免广告至', '暂时没有广告，请稍后再试。'],
  hi: ['24 घंटे बिना विज्ञापन', '2 विज्ञापन देखें', 'दूसरा विज्ञापन देखें', 'बिना विज्ञापन की सुविधा इस समय तक', 'अभी कोई विज्ञापन उपलब्ध नहीं है। बाद में कोशिश करें।'],
  id: ['24 jam tanpa iklan', 'Tonton 2 iklan', 'Tonton iklan kedua', 'Tanpa iklan hingga', 'Belum ada iklan. Coba lagi nanti.'],
  pl: ['24 godziny bez reklam', 'Obejrzyj 2 reklamy', 'Obejrzyj drugą reklamę', 'Bez reklam do', 'Brak dostępnej reklamy. Spróbuj później.'],
  nl: ['24 uur zonder advertenties', 'Bekijk 2 advertenties', 'Bekijk de tweede advertentie', 'Advertentievrij tot', 'Nu geen advertentie beschikbaar. Probeer het later opnieuw.'],
};

interface Props {
  active: boolean;
  expiresAt: number;
  pendingRewards: number;
  busy: boolean;
  rewardUnavailable: boolean;
  online: boolean;
  onWatch: () => void;
}

export function AdFreePassCard({active, expiresAt, pendingRewards, busy, rewardUnavailable, online, onWatch}: Props) {
  const { language } = useTranslation();
  const [title, watchTwo, watchSecond, until, unavailable] = COPY[language];
  const date = active ? new Intl.DateTimeFormat(language, {dateStyle:'short', timeStyle:'short'}).format(expiresAt) : '';
  return (
    <section className="my-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#DFD5EC] bg-[#EFEAF7] px-4 py-3 text-start text-[#5E457A]" aria-label={title}>
      <div className="min-w-0" role="status">
        <h2 className="font-display text-sm font-bold">{title}</h2>
        {active && <p className="text-xs">{until}: <time dateTime={new Date(expiresAt).toISOString()}>{date}</time></p>}
        {!active && rewardUnavailable && <p className="text-xs">{unavailable}</p>}
      </div>
      {active ? <CheckCircle2 aria-hidden="true" className="h-5 w-5 shrink-0" /> : (
        <button type="button" disabled={busy || !online} aria-busy={busy} onClick={onWatch}
          className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#744E9D] px-3 py-2 text-start text-xs font-semibold text-white disabled:opacity-60">
          <Play aria-hidden="true" className="h-4 w-4 shrink-0" />
          {pendingRewards ? watchSecond : watchTwo}{busy ? '…' : ''}
          {!busy && <bdi className="whitespace-nowrap">{pendingRewards}/2</bdi>}
        </button>
      )}
    </section>
  );
}
