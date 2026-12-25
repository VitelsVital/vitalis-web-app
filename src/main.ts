import "./styles/normalize.css";
import "./styles/globalstyles.css";
import "./styles/styles.css";
import "./styles/components.css";

import Navigation from "./components/navigation/Navigation";
import TransitionManager from "./components/transitions/TransitionManager";

import initBarba from "./barba";
import { initLenis } from "./lenis";

const startApplication = async (): Promise<void> => {
  /*
  |--------------------------------------------------------------------------
  | Lenis
  |--------------------------------------------------------------------------
  */

  initLenis();

  /*
  |--------------------------------------------------------------------------
  | Transition Manager
  |--------------------------------------------------------------------------
  */

  const transitionManager = new TransitionManager();

  /*
  |--------------------------------------------------------------------------
  | Navigation
  |--------------------------------------------------------------------------
  */

  const navigation = new Navigation(transitionManager);

  const main = document.querySelector("main");

  if (!main) {
    throw new Error("[Main] <main> element was not found.");
  }

  document.body.insertBefore(navigation.render(), main);

  /*
  |--------------------------------------------------------------------------
  | Barba
  |--------------------------------------------------------------------------
  */

  initBarba(transitionManager);

  /*
  |--------------------------------------------------------------------------
  | Initial Page Boot
  |--------------------------------------------------------------------------
  |
  | Homepage:
  |
  |   A direct visit or hard refresh lands here, so the branded
  |   loading screen plays, independent of the curtain transition.
  |
  | Any other page:
  |
  |   A direct visit or hard refresh gets the curtain's reload
  |   choreography only — no loader.
  |
  */

  if (transitionManager.isHomepageRoute()) {
    await transitionManager.playLoadingScreen();
    await transitionManager.exitLoadingScreen();
  } else {
    const { finished } = transitionManager.playPageTransition("reload");

    await finished;
  }
};

startApplication();
