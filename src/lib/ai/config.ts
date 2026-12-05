// AI settings shared by the server and the browser (no secrets here).

/** Claude Haiku 5.5: fast and low-cost, and plenty for short messages. About $0.0004 per draft. */
export const AI_MODEL = "claude-haiku-5-5";

/** Free AI uses per user per day: drafts, briefs and "where to start" picks share it. */
export const AI_DAILY_LIMIT = 20;

/** LinkedIn's limit for the note on a connection request. */
export const CONNECTION_NOTE_MAX = 300;

/** "Anything to mention?" on a draft. */
export const EXTRA_MAX = 300;
