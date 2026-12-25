import gsap from "gsap";

import TransitionLayer from "../TransitionLayer";
import { getConnectionProfile } from "./ConnectionProfile";

/**
 * |--------------------------------------------------------------------------
 * | Loading Screen
 * |--------------------------------------------------------------------------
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
 *   - Start the shared curtains during exit
 *   - Remove the cover once the curtain covers it
 *
 * LoadingScreen does NOT create transition screens.
 *
 * TransitionLayer owns:
 *
 * - Screen One
 * - Screen Two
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
   * | Curtain Timing
   * |--------------------------------------------------------------------------
   */

  private readonly SCREEN_TWO_DURATION = 1.2;
  private readonly SCREEN_ONE_DURATION = 1.08;

  /**
   * |--------------------------------------------------------------------------
   * | Screen One Delay
   * |--------------------------------------------------------------------------
   */

  private readonly SCREEN_ONE_DELAY = 0.15;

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
   * | Shared Transition Layer
   * |--------------------------------------------------------------------------
   */

  private readonly transitionLayer: TransitionLayer;

  /**
   * |--------------------------------------------------------------------------
   * | Constructor
   * |--------------------------------------------------------------------------
   */

  constructor(transitionLayer: TransitionLayer, isHomepage: boolean) {
    /**
     * |--------------------------------------------------------------------------
     * | Store Dependencies
     * |--------------------------------------------------------------------------
     */

    this.transitionLayer = transitionLayer;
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
     * The CSS for .loading-screen supplies:
     *
     * background: var(--color-dark);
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
   * Cover at initial state
   *       ↓
   * Curtains appear
   *       ↓
   * Curtains start at +5%
   *       ↓
   * Curtains move upward
   *       ↓
   * Screen Two reaches -100%
   *       ↓
   * Cover is removed
   *       ↓
   * Curtains continue upward
   *       ↓
   * Curtains reach -200%
   *       ↓
   * TransitionLayer resets to +5%
   *       ↓
   * TransitionLayer hides
   *
   * This is identical for homepage and non-homepage.
   *
   */

  exit(): Promise<void> {
    return new Promise((resolve) => {
      /**
       * |--------------------------------------------------------------------------
       * | Get Shared Screens
       * |--------------------------------------------------------------------------
       */

      const screenOne = this.transitionLayer.getScreenOne();
      const screenTwo = this.transitionLayer.getScreenTwo();

      /**
       * |--------------------------------------------------------------------------
       * | Prepare Transition Layer
       * |--------------------------------------------------------------------------
       */

      this.transitionLayer.reset();

      /**
       * |--------------------------------------------------------------------------
       * | Show Transition Layer
       * |--------------------------------------------------------------------------
       */

      this.transitionLayer.show();

      /**
       * |--------------------------------------------------------------------------
       * | Layering
       * |--------------------------------------------------------------------------
       */

      gsap.set(screenOne, {
        zIndex: 1,
      });

      gsap.set(screenTwo, {
        zIndex: 2,
      });

      /**
       * |--------------------------------------------------------------------------
       * | Cover Removal State
       * |--------------------------------------------------------------------------
       */

      let coverRemoved = false;

      /**
       * |--------------------------------------------------------------------------
       * | Exit Timeline
       * |--------------------------------------------------------------------------
       */

      const timeline = gsap.timeline({
        onComplete: () => {
          /**
           * |--------------------------------------------------------------------------
           * | Curtains Have Finished
           * |--------------------------------------------------------------------------
           */

          this.transitionLayer.reset();

          /**
           * |--------------------------------------------------------------------------
           * | Hide Shared Layer
           * |--------------------------------------------------------------------------
           */

          this.transitionLayer.hide();

          /**
           * |--------------------------------------------------------------------------
           * | Resolve
           * |--------------------------------------------------------------------------
           */

          resolve();
        },
      });

      /**
       * |--------------------------------------------------------------------------
       * | SCREEN TWO
       * |--------------------------------------------------------------------------
       *
       * Leading curtain.
       *
       * 5% → -200%
       *
       */

      timeline.to(
        screenTwo,
        {
          yPercent: -200,
          duration: this.SCREEN_TWO_DURATION,
          ease: "power3.out",

          /**
           * |--------------------------------------------------------------------------
           * | Remove Cover When Covered
           * |--------------------------------------------------------------------------
           */

          onUpdate: () => {
            const yPercent = Number(gsap.getProperty(screenTwo, "yPercent"));

            if (!coverRemoved && yPercent <= -100) {
              coverRemoved = true;
              this.remove();
            }
          },
        },
        0,
      );

      /**
       * |--------------------------------------------------------------------------
       * | SCREEN ONE
       * |--------------------------------------------------------------------------
       *
       * Follows Screen Two by 150ms.
       *
       * 5% → -200%
       *
       */

      timeline.to(
        screenOne,
        {
          yPercent: -200,
          duration: this.SCREEN_ONE_DURATION,
          ease: "power3.out",
        },
        this.SCREEN_ONE_DELAY,
      );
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
