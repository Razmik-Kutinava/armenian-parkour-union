/* School enum values for admin forms; safe to import in the browser. */

export const schoolStatuses = ['draft', 'published', 'archived'] as const;
export type SchoolStatus = (typeof schoolStatuses)[number];

export const schoolSlotKinds = ['regular', 'open_free'] as const;
export const schoolProductKinds = ['single', 'package'] as const;
