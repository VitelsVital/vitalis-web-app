import gsap from "gsap";

import { getConnectionProfile } from "./ConnectionProfile";

/**
 * |--------------------------------------------------------------------------
 * | Loading Screen
 * |--------------------------------------------------------------------------
 *
 * Fully independent of the curtain-based PageTransition / TransitionLayer.
 * It owns its own single cover panel end to end: showing it, animating
 * progress on it, and exiting by sliding that same panel away. Nothing
 * here is shared with page-to-page navigation.
 *
 * Responsibilities:
 *
 * - Homepage:
 *   - Display the loading screen
 *   - Animate the top progress line
 *   - Reveal VITALIS MULWA from left → right
 *   - Animate the percentage counter
 *   - Resolve play() exactly at 100%
 *
 * - Non-homepage:
 *   - Display only a blank dark cover
 *   - No progress line
 *   - No name
 *   - No counter
 *
 * - Shared:
 *   - Exit by sliding its own single panel upward and off-screen
 *   - Remove the panel once fully clear
 *
 * |--------------------------------------------------------------------------
 * | Hybrid Loading
 * |--------------------------------------------------------------------------
 *
 * Progress is no longer a fixed timer. It is driven by two signals:
 *
 * 1. Real readiness — the document and web fonts have actually finished
 *    loading (window "load" + document.fonts.ready).
 *
 * 2. Connection pacing — the Network Information API (when available)
 *    estimates how fast that real readiness is likely to arrive, so the
 *    visible climb feels proportional instead of racing ahead of the
 *    network or crawling on a fast one.
 *
 * A minimum display duration keeps the loader from flashing on very fast
 * devices, and a maximum wait caps how long a slow or stalled connection
 * can hold the loader before it finishes anyway.
 *
 * |--------------------------------------------------------------------------
 */

export default class LoadingScreen {
  /**
   * |--------------------------------------------------------------------------
   * | Progress Ceilings
   * |--------------------------------------------------------------------------
   *
   * The climb never reaches 100 on its own. It approaches CLIMB_CEILING,
   * then trickles toward TRICKLE_CEILING while waiting for real readiness.
   * The jump to 100 only happens once content is actually ready.
   *
   */

  private readonly CLIMB_CEILING = 92;
  private readonly TRICKLE_CEILING = 98;
  private readonly FINISH_DURATION = 0.35;

  /**
   * |--------------------------------------------------------------------------
   * | Non-Homepage Minimum Display
   * |--------------------------------------------------------------------------
   */

  private readonly NON_HOMEPAGE_MIN_DISPLAY = 0.3;

  /**
   * |--------------------------------------------------------------------------
   * | Exit Timing
   * |--------------------------------------------------------------------------
   *
   * The loader's own panel slides upward and off-screen — same direction
   * and feel as the rest of the site's motion, but a single independent
   * panel, not the shared two-screen curtain.
   *
   */

  private readonly EXIT_DURATION = 1.2;

  /**
   * |--------------------------------------------------------------------------
   * | Mode
   * |--------------------------------------------------------------------------
   */

  private readonly isHomepage: boolean;

  /**
   * |--------------------------------------------------------------------------
   * | Elements
   * |--------------------------------------------------------------------------
   */

  private readonly container: HTMLDivElement;

  private readonly progressLine: HTMLDivElement | null;
  private readonly loaderContent: HTMLDivElement | null;
  private readonly name: HTMLDivElement | null;
  private readonly nameBright: HTMLDivElement | null;
  private readonly counter: HTMLDivElement | null;

  /**
   * |--------------------------------------------------------------------------
   * | Constructor
   * |--------------------------------------------------------------------------
   */

  constructor(isHomepage: boolean) {
    /**
     * |--------------------------------------------------------------------------
     * | Store Dependencies
     * |--------------------------------------------------------------------------
     */

    this.isHomepage = isHomepage;

    /**
     * |--------------------------------------------------------------------------
     * | Container
     * |--------------------------------------------------------------------------
     *
     * The container always exists.
     *
     * Homepage:
     *   Contains the actual loader.
     *
     * Non-homepage:
     *   Contains NOTHING except the dark cover.
     *
     * This is intentional. We do not create hidden loader elements on
     * non-homepage pages because they could still contribute to a flash
     * during the first paint.
     */

    this.container = document.createElement("div");
    this.container.className = "loading-screen";

    /**
     * |--------------------------------------------------------------------------
     * | Non-homepage
     * |--------------------------------------------------------------------------
     *
     * Stop here.
     *
     * The CSS for .loading-screen supplies the dark texture background.
     *
     * No loader line.
     * No name.
     * No counter.
     */

    if (!this.isHomepage) {
      this.progressLine = null;
      this.loaderContent = null;
      this.name = null;
      this.nameBright = null;
      this.counter = null;

      return;
    }

    /**
     * |--------------------------------------------------------------------------
     * | Homepage Loader
     * |--------------------------------------------------------------------------
     */

    /**
     * | Progress Line
     * |--------------------------------------------------------------------------
     */

    this.progressLine = document.createElement("div");
    this.progressLine.className = "loading-screen-line";

    /**
     * | Loader Content
     * |--------------------------------------------------------------------------
     */

    this.loaderContent = document.createElement("div");
    this.loaderContent.className = "loader-content";

    /**
     * | Name
     * |--------------------------------------------------------------------------
     */

    this.name = document.createElement("div");
    this.name.className = "loading-screen-name";
    this.name.textContent = "VITALIS MULWA";

    /**
     * | Bright Name
     * |--------------------------------------------------------------------------
     */

    this.nameBright = document.createElement("div");
    this.nameBright.className = "loading-screen-name-bright";
    this.nameBright.textContent = "VITALIS MULWA";

    this.name.appendChild(this.nameBright);

    /**
     * | Counter
     * |--------------------------------------------------------------------------
     */

    this.counter = document.createElement("div");
    this.counter.className = "loading-screen-counter";
    this.counter.textContent = "0";

    /**
     * | Assemble Loader Content
     * |--------------------------------------------------------------------------
     */

    this.loaderContent.append(this.name, this.counter);

    /**
     * | Assemble Loading Screen
     * |--------------------------------------------------------------------------
     */

    this.container.append(this.progressLine, this.loaderContent);
  }

  /**
   * |--------------------------------------------------------------------------
   * | Get Element
   * |--------------------------------------------------------------------------
   */

  getElement(): HTMLDivElement {
    return this.container;
  }

  /**
   * |--------------------------------------------------------------------------
   * | Render
   * |--------------------------------------------------------------------------
   */

  render(): HTMLDivElement {
    return this.container;
  }

  /**
   * |--------------------------------------------------------------------------
   * | PLAY
   * |--------------------------------------------------------------------------
   *
   * Homepage:
   *
   *   0 → 100
   *
   * Non-homepage:
   *
   *   Nothing to animate.
   *   Resolve immediately.
   *
   * The dark cover remains visible until exit() is called.
   */

  play(): Promise<void> {
    /**
     * |--------------------------------------------------------------------------
     * | Non-homepage
     * |--------------------------------------------------------------------------
     *
     * No visible progress, but the dark cover still waits for real
     * readiness (capped) so the curtain never lifts onto an unloaded page.
     *
     */

    if (!this.isHomepage) {
      gsap.set(this.container, {
        autoAlpha: 1,
      });

      return this.waitForHybridReadiness(this.NON_HOMEPAGE_MIN_DISPLAY);
    }

    /**
     * |--------------------------------------------------------------------------
     * | Homepage Loader
     * |--------------------------------------------------------------------------
     */

    return new Promise((resolve) => {
      /**
       * |--------------------------------------------------------------------------
       * | Initial Visibility
       * |--------------------------------------------------------------------------
       */

      gsap.set(this.container, {
        autoAlpha: 1,
      });

      /**
       * |--------------------------------------------------------------------------
       * | Reset Progress Line
       * |--------------------------------------------------------------------------
       */

      gsap.set(this.progressLine!, {
        scaleX: 0,
        transformOrigin: "left center",
      });

      /**
       * |--------------------------------------------------------------------------
       * | Reset Name Reveal
       * |--------------------------------------------------------------------------
       */

      gsap.set(this.nameBright!, {
        clipPath: "inset(0 100% 0 0)",
      });

      /**
       * |--------------------------------------------------------------------------
       * | Reset Content
       * |--------------------------------------------------------------------------
       *
       * Only opacity is reset here. Position is owned entirely by CSS
       * (transform: translate(-50%, ...) for centering) — GSAP must never
       * touch x/y/yPercent on these elements, or it will write its own
       * inline transform and silently erase that centering.
       *
       */

      gsap.set([this.name!, this.counter!], {
        opacity: 1,
      });

      /**
       * |--------------------------------------------------------------------------
       * | Shared Progress
       * |--------------------------------------------------------------------------
       */

      const progress = {
        value: 0,
      };

      /**
       * |--------------------------------------------------------------------------
       * | Visual Update
       * |--------------------------------------------------------------------------
       */

      const updateVisuals = () => {
        const value = Math.round(progress.value);

        /**
         * | Counter
         * |--------------------------------------------------------------------------
         */

        this.counter!.textContent = `${value}`;

        /**
         * | Progress Line
         * |--------------------------------------------------------------------------
         */

        gsap.set(this.progressLine!, {
          scaleX: progress.value / 100,
        });

        /**
         * | Name Reveal
         * |--------------------------------------------------------------------------
         */

        gsap.set(this.nameBright!, {
          clipPath: `inset(0 ${100 - progress.value}% 0 0)`,
        });
      };

      /**
       * |--------------------------------------------------------------------------
       * | Finish
       * |--------------------------------------------------------------------------
       *
       * Called only once real readiness (and the minimum display time) has
       * resolved. Jumps whatever the current value is to exactly 100.
       *
       */

      const finish = () => {
        gsap.killTweensOf(progress);

        gsap.to(progress, {
          value: 100,
          duration: this.FINISH_DURATION,
          ease: "power2.out",
          onUpdate: updateVisuals,
          onComplete: () => {
            this.counter!.textContent = "100";

            gsap.set(this.progressLine!, {
              scaleX: 1,
            });

            gsap.set(this.nameBright!, {
              clipPath: "inset(0 0% 0 0)",
            });

            /**
             * |--------------------------------------------------------------------------
             * | Loader Remains Visible
             * |--------------------------------------------------------------------------
             *
             * The caller decides when exit() begins.
             */

            resolve();
          },
        });
      };

      /**
       * |--------------------------------------------------------------------------
       * | Connection-Paced Climb
       * |--------------------------------------------------------------------------
       *
       * Climbs toward CLIMB_CEILING at a pace set by the connection
       * profile, then trickles slowly toward TRICKLE_CEILING so the bar
       * keeps inching forward instead of freezing while real content is
       * still loading.
       *
       */

      const profile = getConnectionProfile();

      gsap.to(progress, {
        value: this.CLIMB_CEILING,
        duration: profile.climbDuration,
        ease: "power2.out",
        onUpdate: updateVisuals,
        onComplete: () => {
          gsap.to(progress, {
            value: this.TRICKLE_CEILING,
            duration: profile.maxWaitDuration,
            ease: "sine.out",
            onUpdate: updateVisuals,
          });
        },
      });

      /**
       * |--------------------------------------------------------------------------
       * | Real Readiness
       * |--------------------------------------------------------------------------
       *
       * Finish only once real content is ready AND the minimum display
       * time has elapsed — whichever is later.
       *
       */

      this.waitForHybridReadiness(profile.minDisplayDuration).then(finish);
    });
  }

  /**
   * |--------------------------------------------------------------------------
   * | Wait For Hybrid Readiness
   * |--------------------------------------------------------------------------
   *
   * Resolves once real content is ready (document + fonts), respecting:
   *
   * - A minimum display duration, so loading never flashes.
   * - A maximum wait duration (from the connection profile), so a slow
   *   or stalled connection never holds the loader indefinitely.
   *
   */

  private waitForHybridReadiness(minDisplayDuration: number): Promise<void> {
    const profile = getConnectionProfile();
    const start = performance.now();

    const ready = Promise.race([
      this.getRealReadinessPromise(),
      new Promise<void>((resolve) => {
        setTimeout(resolve, profile.maxWaitDuration * 1000);
      }),
    ]);

    return ready.then(() => {
      const elapsed = (performance.now() - start) / 1000;
      const remaining = Math.max(0, minDisplayDuration - elapsed);

      if (remaining <= 0) {
        return;
      }

      return new Promise<void>((resolve) => {
        setTimeout(resolve, remaining * 1000);
      });
    });
  }

  /**
   * |--------------------------------------------------------------------------
   * | Real Readiness Signal
   * |--------------------------------------------------------------------------
   *
   * Resolves once the document and web fonts have actually finished
   * loading — the real, network-driven signal behind the hybrid loader.
   *
   */

  private getRealReadinessPromise(): Promise<void> {
    const documentReady: Promise<void> =
      document.readyState === "complete"
        ? Promise.resolve()
        : new Promise((resolve) => {
            window.addEventListener("load", () => resolve(), {
              once: true,
            });
          });

    const fontsReady: Promise<void> = document.fonts
      ? document.fonts.ready.then(() => undefined)
      : Promise.resolve();

    return Promise.all([documentReady, fontsReady]).then(() => undefined);
  }

  /**
   * |--------------------------------------------------------------------------
   * | EXIT
   * |--------------------------------------------------------------------------
   *
   * Visual sequence:
   *
   * Panel at rest (yPercent: 0)
   *       ↓
   * Panel slides upward
   *       ↓
   * Panel fully clears the viewport (yPercent: -100)
   *       ↓
   * Panel is removed
   *
   * One independent panel. No shared curtain screens.
   *
   */

  exit(): Promise<void> {
    return new Promise((resolve) => {
      gsap.to(this.container, {
        yPercent: -100,
        duration: this.EXIT_DURATION,
        ease: "power3.out",
        onComplete: () => {
          this.remove();

          resolve();
        },
      });
    });
  }

  /**
   * |--------------------------------------------------------------------------
   * | Hide
   * |--------------------------------------------------------------------------
   */

  hide(): void {
    gsap.set(this.container, {
      autoAlpha: 0,
    });
  }

  /**
   * |--------------------------------------------------------------------------
   * | Remove
   * |--------------------------------------------------------------------------
   */

  remove(): void {
    gsap.killTweensOf([
      this.container,
      this.progressLine,
      this.loaderContent,
      this.name,
      this.nameBright,
      this.counter,
    ]);

    this.container.remove();
  }

  /**
   * |--------------------------------------------------------------------------
   * | Destroy
   * |--------------------------------------------------------------------------
   */

  destroy(): void {
    gsap.killTweensOf([
      this.container,
      this.progressLine,
      this.loaderContent,
      this.name,
      this.nameBright,
      this.counter,
    ]);

    this.container.remove();
  }
}
