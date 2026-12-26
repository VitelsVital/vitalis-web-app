import gsap from "gsap";
import type TransitionLayer from "../TransitionLayer";
import { getConnectionProfile } from "./ConnectionProfile";

/**
 * |--------------------------------------------------------------------------
 * | Loader
 * |--------------------------------------------------------------------------
 *
 * Homepage:
 *   - Dark fullscreen layer + orange layer behind it.
 *   - Top progress line, name reveal, counter reveal.
 *   - Counter counts 0 → 100, paced by a hybrid of real connectivity and
 *     real page readiness (see "Hybrid Loading" below).
 *   - Exit: dark layer slides up first; orange layer follows slower.
 *
 * Non-homepage:
 *   - Dark cover only (no line, name, or counter).
 *
 * Shared:
 *   - Locks scrolling while visible.
 *   - Unlocks scrolling after exit.
 *   - Removes layers from the DOM after exit.
 *
 * |--------------------------------------------------------------------------
 * | Hybrid Loading
 * |--------------------------------------------------------------------------
 *
 * Progress is driven by two signals:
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

export default class Loader {
  /**
   * |--------------------------------------------------------------------------
   * | Exit timing
   * |--------------------------------------------------------------------------
   */

  private readonly EXIT_DELAY = 0.3;
  private readonly EXIT_DURATION = 0.9;
  private readonly CONTENT_EXIT_DURATION = 0.3;

  /**
   * |--------------------------------------------------------------------------
   * | Orange layer timing
   * |--------------------------------------------------------------------------
   */

  private readonly ORANGE_EXIT_DURATION = 1.25;
  private readonly ORANGE_EXIT_DELAY = 0.08;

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
  private readonly orangeLayer: HTMLDivElement;

  private readonly progressLine: HTMLDivElement | null;
  private readonly loaderCenter: HTMLDivElement | null;

  private readonly name: HTMLDivElement | null;
  private readonly nameBright: HTMLDivElement | null;

  private readonly counter: HTMLDivElement | null;
  private readonly counterBright: HTMLDivElement | null;

  /**
   * |--------------------------------------------------------------------------
   * | State
   * |--------------------------------------------------------------------------
   */

  private timer: ReturnType<typeof setTimeout> | null = null;
  private exitPromise: Promise<void> | null = null;

  private destroyed = false;

  /**
   * |--------------------------------------------------------------------------
   * | Constructor
   * |--------------------------------------------------------------------------
   */

  constructor(_transitionLayer: TransitionLayer, isHomepage: boolean) {
    this.isHomepage = isHomepage;

    /**
     * Orange background layer
     */

    this.orangeLayer = document.createElement("div");
    this.orangeLayer.className = "loader-orange-layer";

    /**
     * Dark loader
     */

    this.container = document.createElement("div");
    this.container.className = "loading-screen";

    /**
     * Non-homepage
     */

    if (!this.isHomepage) {
      this.progressLine = null;
      this.loaderCenter = null;

      this.name = null;
      this.nameBright = null;

      this.counter = null;
      this.counterBright = null;

      return;
    }

    /**
     * Progress line
     */

    this.progressLine = document.createElement("div");
    this.progressLine.className = "loader-line";

    /**
     * Loader center
     */

    this.loaderCenter = document.createElement("div");
    this.loaderCenter.className = "loader-center";

    /**
     * Name (dark + bright overlay)
     */

    this.name = document.createElement("div");
    this.name.className = "loader-name";
    this.name.textContent = "VITALIS MULWA";

    this.nameBright = document.createElement("div");
    this.nameBright.className = "loader-name-bright";
    this.nameBright.textContent = "VITALIS MULWA";

    this.name.appendChild(this.nameBright);

    /**
     * Counter (dark + bright overlay)
     */

    this.counter = document.createElement("div");
    this.counter.className = "loader-counter";
    this.counter.textContent = "0";

    this.counterBright = document.createElement("div");
    this.counterBright.className = "loader-counter-bright";
    this.counterBright.textContent = "0";

    this.counter.appendChild(this.counterBright);

    /**
     * Assemble
     */

    this.loaderCenter.appendChild(this.name);
    this.container.append(this.progressLine, this.loaderCenter, this.counter);
  }

  /**
   * |--------------------------------------------------------------------------
   * | Mount layers
   * |--------------------------------------------------------------------------
   */

  private mountLayers(): void {
    if (!this.orangeLayer.isConnected) {
      document.body.appendChild(this.orangeLayer);
    }

    if (!this.container.isConnected) {
      document.body.appendChild(this.container);
    }

    gsap.set(this.orangeLayer, { yPercent: 0, autoAlpha: 1 });
    gsap.set(this.container, { yPercent: 0, autoAlpha: 1 });
  }

  /**
   * |--------------------------------------------------------------------------
   * | Accessors
   * |--------------------------------------------------------------------------
   */

  getElement(): HTMLDivElement {
    return this.container;
  }

  render(): HTMLDivElement {
    return this.container;
  }

  /**
   * |--------------------------------------------------------------------------
   * | Play
   * |--------------------------------------------------------------------------
   */

  play(): Promise<void> {
    if (this.destroyed) {
      return Promise.resolve();
    }

    this.mountLayers();

    if (!this.isHomepage) {
      document.body.classList.add("is-loading");
      return Promise.resolve();
    }

    if (this.exitPromise) {
      return this.exitPromise;
    }

    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    document.body.classList.add("is-loading");

    gsap.killTweensOf([
      this.container,
      this.orangeLayer,
      this.progressLine,
      this.loaderCenter,
      this.name,
      this.nameBright,
      this.counter,
      this.counterBright,
    ]);

    gsap.set(this.container, { yPercent: 0, autoAlpha: 1 });
    gsap.set(this.orangeLayer, { yPercent: 0, autoAlpha: 1 });

    gsap.set(this.progressLine!, {
      scaleX: 0,
      transformOrigin: "left center",
    });

    gsap.set(this.nameBright!, { clipPath: "inset(0 100% 0 0)" });
    gsap.set(this.counterBright!, { clipPath: "inset(0 100% 0 0)" });

    gsap.set([this.name, this.nameBright, this.counter, this.counterBright], {
      yPercent: 0,
      y: 0,
      opacity: 1,
    });

    return new Promise((resolve) => {
      if (this.destroyed) {
        resolve();
        return;
      }

      /**
       * |--------------------------------------------------------------------------
       * | Shared Progress
       * |--------------------------------------------------------------------------
       */

      const progress = { value: 0 };

      /**
       * |--------------------------------------------------------------------------
       * | Visual Update
       * |--------------------------------------------------------------------------
       */

      const updateVisuals = (): void => {
        const value = Math.round(progress.value);
        const text = `${value}`;

        this.counter!.firstChild!.textContent = text;
        this.counterBright!.textContent = text;

        gsap.set(this.progressLine!, { scaleX: progress.value / 100 });

        gsap.set(this.nameBright!, {
          clipPath: `inset(0 ${100 - progress.value}% 0 0)`,
        });

        gsap.set(this.counterBright!, {
          clipPath: `inset(0 ${100 - progress.value}% 0 0)`,
        });
      };

      /**
       * |--------------------------------------------------------------------------
       * | Finish
       * |--------------------------------------------------------------------------
       *
       * Called only once real readiness (and the minimum display time) has
       * resolved. Jumps whatever the current value is to exactly 100, then
       * starts the exit after EXIT_DELAY.
       *
       */

      const finish = (): void => {
        if (this.destroyed) {
          resolve();
          return;
        }

        gsap.killTweensOf(progress);

        gsap.to(progress, {
          value: 100,
          duration: this.FINISH_DURATION,
          ease: "power2.out",
          onUpdate: updateVisuals,
          onComplete: () => {
            this.counter!.firstChild!.textContent = "100";
            this.counterBright!.textContent = "100";

            gsap.set(this.progressLine!, { scaleX: 1 });

            gsap.set([this.nameBright!, this.counterBright!], {
              clipPath: "inset(0 0% 0 0)",
            });

            this.timer = setTimeout(() => {
              this.exit().then(resolve);
            }, this.EXIT_DELAY);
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
   * | Exit
   * |--------------------------------------------------------------------------
   *
   * Dark layer slides up first; orange layer follows slower.
   *
   * |--------------------------------------------------------------------------
   */

  exit(): Promise<void> {
    if (this.exitPromise) {
      return this.exitPromise;
    }

    if (this.destroyed) {
      return Promise.resolve();
    }

    gsap.killTweensOf([
      this.container,
      this.orangeLayer,
      this.name,
      this.nameBright,
      this.counter,
      this.counterBright,
    ]);

    this.exitPromise = new Promise((resolve) => {
      const timeline = gsap.timeline({
        onComplete: () => {
          document.body.classList.remove("is-loading");
          this.remove();
          resolve();
        },
      });

      if (this.isHomepage) {
        timeline.to(
          [this.name, this.counter],
          {
            yPercent: -80,
            opacity: 0,
            duration: this.CONTENT_EXIT_DURATION,
            ease: "power3.out",
          },
          0,
        );
      }

      timeline.to(
        this.container,
        {
          yPercent: -100,
          duration: this.EXIT_DURATION,
          ease: "power3.out",
        },
        0,
      );

      timeline.to(
        this.orangeLayer,
        {
          yPercent: -100,
          duration: this.ORANGE_EXIT_DURATION,
          ease: "power3.out",
        },
        this.ORANGE_EXIT_DELAY,
      );
    });

    return this.exitPromise;
  }

  /**
   * |--------------------------------------------------------------------------
   * | Hide / Remove / Destroy
   * |--------------------------------------------------------------------------
   */

  hide(): void {
    gsap.set(this.container, { autoAlpha: 0 });
    gsap.set(this.orangeLayer, { autoAlpha: 0 });
  }

  remove(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    this.container.remove();
    this.orangeLayer.remove();
  }

  destroy(): void {
    this.destroyed = true;

    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }

    gsap.killTweensOf([
      this.container,
      this.orangeLayer,
      this.progressLine,
      this.loaderCenter,
      this.name,
      this.nameBright,
      this.counter,
      this.counterBright,
    ]);

    document.body.classList.remove("is-loading");

    this.container.remove();
    this.orangeLayer.remove();
  }
}
