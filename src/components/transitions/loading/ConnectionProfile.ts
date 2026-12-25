/**
 * |--------------------------------------------------------------------------
 * | Connection Profile
 * |--------------------------------------------------------------------------
 *
 * Reads the Network Information API (when the browser supports it) to pace
 * the loader's progress climb before real content is confirmed ready.
 *
 * This is pacing only — it never decides whether loading is "done". Actual
 * completion always comes from real readiness signals (document + fonts).
 *
 * |--------------------------------------------------------------------------
 */

export type ConnectionCategory = "slow" | "medium" | "fast" | "unknown";

export interface ConnectionProfile {
  category: ConnectionCategory;

  /** Seconds to climb toward the progress ceiling before real load resolves. */
  climbDuration: number;

  /** Minimum seconds the loader stays visible, even if load finishes instantly. */
  minDisplayDuration: number;

  /** Maximum seconds to wait for real load before finishing anyway. */
  maxWaitDuration: number;
}

interface NetworkInformationLike {
  effectiveType?: string;
  downlink?: number;
  saveData?: boolean;
}

type NavigatorWithConnection = Navigator & {
  connection?: NetworkInformationLike;
  mozConnection?: NetworkInformationLike;
  webkitConnection?: NetworkInformationLike;
};

const PROFILES: Record<ConnectionCategory, ConnectionProfile> = {
  slow: {
    category: "slow",
    climbDuration: 3.6,
    minDisplayDuration: 1.8,
    maxWaitDuration: 9,
  },

  medium: {
    category: "medium",
    climbDuration: 2.2,
    minDisplayDuration: 1.3,
    maxWaitDuration: 6,
  },

  fast: {
    category: "fast",
    climbDuration: 1.0,
    minDisplayDuration: 0.9,
    maxWaitDuration: 4,
  },

  /**
   * | Unknown
   * |--------------------------------------------------------------------------
   *
   * Browsers without the Network Information API (Safari, Firefox) fall
   * here. Treated as a safe middle ground rather than assuming "fast".
   */

  unknown: {
    category: "unknown",
    climbDuration: 1.6,
    minDisplayDuration: 1.1,
    maxWaitDuration: 6,
  },
};

function readConnection(): NetworkInformationLike | null {
  const nav = navigator as NavigatorWithConnection;

  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null;
}

export function getConnectionProfile(): ConnectionProfile {
  const connection = readConnection();

  if (!connection) {
    return PROFILES.unknown;
  }

  if (connection.saveData) {
    return PROFILES.slow;
  }

  const effectiveType = connection.effectiveType;

  if (effectiveType === "slow-2g" || effectiveType === "2g") {
    return PROFILES.slow;
  }

  if (effectiveType === "3g") {
    return PROFILES.medium;
  }

  if (typeof connection.downlink === "number") {
    if (connection.downlink < 1.5) {
      return PROFILES.slow;
    }

    if (connection.downlink < 5) {
      return PROFILES.medium;
    }

    return PROFILES.fast;
  }

  if (effectiveType === "4g") {
    return PROFILES.fast;
  }

  return PROFILES.unknown;
}
