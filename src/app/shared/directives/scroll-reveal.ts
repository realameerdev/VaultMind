import {isPlatformBrowser} from '@angular/common';
import {
  AfterViewInit,
  DestroyRef,
  Directive,
  ElementRef,
  PLATFORM_ID,
  inject,
  input,
} from '@angular/core';
import {animate} from 'motion';

type RevealAnimation = ReturnType<typeof animate>;

@Directive({
  selector: '[appScrollReveal]',
})
export class ScrollReveal implements AfterViewInit {
  private readonly elRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly platformId = inject(PLATFORM_ID);
  private readonly destroyRef = inject(DestroyRef);

  readonly revealDelay = input<number>(0);

  private activeAnimation: RevealAnimation | null = null;
  private isCurrentlyVisible = false;

  ngAfterViewInit(): void {
    if (!isPlatformBrowser(this.platformId)) return;

    const el = this.elRef.nativeElement;
    if (
      typeof window === 'undefined' ||
      typeof IntersectionObserver === 'undefined' ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const initialRect = el.getBoundingClientRect();
    const inInitialViewport =
      initialRect.top < window.innerHeight * 0.96 && initialRect.bottom > 0;

    if (inInitialViewport) {
      this.playEnterAnimation(el, true);
    } else {
      this.setPreRevealState(el);
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            if (!this.isCurrentlyVisible) {
              this.playEnterAnimation(el, false);
            }
          } else {
            const rect = entry.boundingClientRect;
            const fullyOutside =
              rect.bottom <= 0 || rect.top >= window.innerHeight;
            if (fullyOutside && this.isCurrentlyVisible) {
              this.setPreRevealState(el);
            }
          }
        }
      },
      {
        threshold: 0.02,
      },
    );

    observer.observe(el);

    this.destroyRef.onDestroy(() => {
      observer.disconnect();
      this.activeAnimation?.stop();
      this.activeAnimation = null;
    });
  }

  private setPreRevealState(el: HTMLElement): void {
    this.isCurrentlyVisible = false;
    this.activeAnimation?.stop();
    this.activeAnimation = null;
    el.style.transition = 'none';
    el.style.opacity = '0';
    el.style.transform = 'translate3d(0, 26px, 0) scale(0.96)';
  }

  private playEnterAnimation(el: HTMLElement, subtleInitial: boolean): void {
    this.isCurrentlyVisible = true;
    this.activeAnimation?.stop();

    const startY = subtleInitial ? 16 : 26;
    const startScale = subtleInitial ? 0.975 : 0.96;
    const delaySec = Math.max(0, this.revealDelay()) / 1000;

    el.style.transition = 'none';
    el.style.willChange = 'transform, opacity';

    const animation = animate(
      el,
      {
        opacity: [0, 1],
        y: [startY, 0],
        scale: [startScale, 1],
      },
      {
        duration: 0.48,
        delay: delaySec,
        ease: [0.22, 1, 0.36, 1],
      },
    );

    this.activeAnimation = animation;
    void animation.finished
      .then(() => {
        if (this.isCurrentlyVisible) {
          el.style.transition = '';
          el.style.transform = '';
          el.style.opacity = '';
          el.style.willChange = '';
        }
      })
      .catch(() => {
        // Animation was stopped when element left viewport
      });
  }
}
