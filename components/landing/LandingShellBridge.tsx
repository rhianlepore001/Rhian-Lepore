import { useEffect } from 'react';
import type { PhoneMode } from './PhoneStage';

type Niche = 'barber' | 'beauty';

interface ShellActions {
  onNiche: (niche: Niche) => void;
  onCta: LandingShellBridgeProps['onCta'];
  onDemo: () => void;
  onWhatsApp: () => void;
  onScroll: (id: string) => void;
  setMenu: LandingShellBridgeProps['setMenu'];
}

const shellActions = new WeakMap<HTMLElement, { current: ShellActions }>();

function bindShellClicks(shell: HTMLElement, actions: ShellActions) {
  let box = shellActions.get(shell);
  if (!box) {
    box = { current: actions };
    shellActions.set(shell, box);
    shell.addEventListener('click', event => {
      const act = box?.current;
      if (!act) return;
      const target = (event.target as HTMLElement | null)?.closest('a, button');
      if (!target || !shell.contains(target)) return;
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
      if (target.classList.contains('landing-skip') || target.classList.contains('landing-brand')) {
        event.preventDefault();
        act.onScroll('landing-main');
        return;
      }
      const scroll = target.getAttribute('data-scroll');
      if (scroll) {
        event.preventDefault();
        act.onScroll(scroll);
        return;
      }
      const picked = target.getAttribute('data-shell-niche');
      if (picked === 'barber' || picked === 'beauty') {
        act.onNiche(picked);
        return;
      }
      if (target.classList.contains('landing-menu')) {
        act.setMenu(current => !current);
        return;
      }
      const cta = target.getAttribute('data-cta');
      if (cta === 'free_trial_header') act.onCta('free_trial_header', 'header');
      if (cta === 'free_trial_hero') act.onCta('free_trial_hero', 'hero');
      if (cta === 'free_trial_salon') act.onCta('free_trial_salon', 'header');
      if (target.classList.contains('landing-demo-jump')) act.onDemo();
      if (target.getAttribute('href')?.includes('wa.me')) act.onWhatsApp();
    });
  }
  box.current = actions;
}

interface LandingShellBridgeProps {
  shell: HTMLElement;
  niche: Niche;
  line1: string;
  line2: string;
  signupHref: string;
  loginHref: string;
  demoStartHref: string;
  phoneMode: PhoneMode;
  menu: boolean;
  scrolled: boolean;
  setMenu: (value: boolean | ((current: boolean) => boolean)) => void;
  notice: readonly [string, string, string];
  noticeOn: boolean;
  businessName: string;
  onNiche: (niche: Niche) => void;
  onCta: (id: 'free_trial_header' | 'free_trial_hero' | 'free_trial_salon', position: 'header' | 'hero') => void;
  onDemo: () => void;
  onWhatsApp: () => void;
  onScroll: (id: string) => void;
}

const heroSrc = (niche: Niche) => niche === 'barber'
  ? '/landing/phone-barber-dashboard-lcp.webp'
  : '/landing/phone-beauty-dashboard.webp';
const BARBER_HERO_SRCSET = '/landing/phone-barber-dashboard-lcp.webp 600w, /landing/phone-barber-dashboard.webp 990w';
const BARBER_HERO_SIZES = '(max-width: 480px) 81vw, 404px';

export function LandingShellBridge({
  shell,
  niche,
  line1,
  line2,
  signupHref,
  loginHref,
  demoStartHref,
  phoneMode,
  menu,
  scrolled,
  setMenu,
  notice,
  noticeOn,
  businessName,
  onNiche,
  onCta,
  onDemo,
  onWhatsApp,
  onScroll,
}: LandingShellBridgeProps) {
  useEffect(() => {
    shell.dataset.phone = phoneMode;
    shell.dataset.niche = niche;
    shell.querySelector('.landing-hero')?.setAttribute('data-niche', niche);
    const nav = shell.querySelector('.landing-nav');
    if (nav) nav.setAttribute('data-scrolled', String(scrolled));

    const spans = shell.querySelectorAll('#landing-title span');
    if (spans[0] && spans[0].textContent !== line1) spans[0].textContent = line1;
    if (spans[1] && spans[1].textContent !== line2) spans[1].textContent = line2;

    const image = shell.querySelector<HTMLImageElement>('#landing-lcp');
    const src = heroSrc(niche);
    if (image) {
      if (niche === 'barber') {
        if (image.getAttribute('srcset') !== BARBER_HERO_SRCSET) image.setAttribute('srcset', BARBER_HERO_SRCSET);
        if (image.getAttribute('sizes') !== BARBER_HERO_SIZES) image.setAttribute('sizes', BARBER_HERO_SIZES);
      } else {
        image.removeAttribute('srcset');
      }
      if (!image.src.endsWith(src)) image.src = src;
      image.alt = `Início do AgendiX com dados fictícios de ${businessName}`;
    }

    shell.querySelectorAll<HTMLAnchorElement>('[data-shell-signup]').forEach(link => {
      if (link.getAttribute('href') !== signupHref) link.setAttribute('href', signupHref);
    });
    const login = shell.querySelector<HTMLAnchorElement>('[data-shell-login]');
    if (login && login.getAttribute('href') !== loginHref) login.setAttribute('href', loginHref);
    const demo = shell.querySelector<HTMLAnchorElement>('.landing-demo-jump');
    if (demo && demo.getAttribute('href') !== demoStartHref) demo.setAttribute('href', demoStartHref);

    shell.querySelectorAll<HTMLButtonElement>('[data-shell-niche]').forEach(button => {
      button.setAttribute('aria-pressed', String(button.dataset.shellNiche === niche));
    });

    const toast = shell.querySelector<HTMLElement>('.landing-toast');
    toast?.classList.toggle('agx-ios-notif-in', noticeOn);
    const lines = shell.querySelectorAll('.landing-toast p');
    if (lines[0] && lines[0].textContent !== notice[0]) lines[0].textContent = notice[0];
    if (lines[1] && lines[1].textContent !== notice[1]) lines[1].textContent = notice[1];
    if (lines[2] && lines[2].textContent !== notice[2]) lines[2].textContent = notice[2];

    const navigation = shell.querySelector('#landing-navigation');
    navigation?.classList.toggle('is-open', menu);
    const trigger = shell.querySelector<HTMLButtonElement>('.landing-menu');
    if (trigger) {
      trigger.setAttribute('aria-expanded', String(menu));
      trigger.setAttribute('aria-label', menu ? 'Fechar menu' : 'Abrir menu');
    }
  }, [shell, niche, line1, line2, signupHref, loginHref, demoStartHref, phoneMode, menu, scrolled, notice, noticeOn, businessName]);

  bindShellClicks(shell, { onNiche, onCta, onDemo, onWhatsApp, onScroll, setMenu });

  return null;
}
