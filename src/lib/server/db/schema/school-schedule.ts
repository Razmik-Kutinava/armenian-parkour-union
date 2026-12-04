import { sql } from 'drizzle-orm';
import {
	type AnyPgColumn,
	check,
	index,
	pgTable,
	smallint,
	text,
	time,
	timestamp,
	uniqueIndex,
	uuid
} from 'drizzle-orm/pg-core';
import { contentStatus, schoolSlotKind } from './enums';
import { schoolGroups, trainingPlaces } from './school';
import { users } from './users';

/* docs/02-DATABASE.md section 13 (templates, slots, attend intents). */

const createdAt = () => timestamp('created_at', { withTimezone: true }).notNull().defaultNow();
const updatedAt = () =>
	timestamp('updated_at', { withTimezone: true })
		.notNull()
		.defaultNow()
		.$onUpdate(() => new Date());

/** Recurring weekly pattern; concrete slots are expanded into `school_slots`. */
export const schoolSlotTemplates = pgTable(
	'school_slot_templates',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		groupId: uuid('group_id')
			.notNull()
			.references(() => schoolGroups.id),
		placeId: uuid('place_id')
			.notNull()
			.references(() => trainingPlaces.id),
		trainerUserId: uuid('trainer_user_id')
			.notNull()
			.references(() => users.id),
		/** 0 = Sunday … 6 = Saturday (JS `getDay`). */
		weekday: smallint('weekday').notNull(),
		startTime: time('start_time').notNull(),
		durationMinutes: smallint('duration_minutes').notNull(),
		kind: schoolSlotKind('kind').notNull().default('regular'),
		/** `null` — unlimited. */
		capacity: smallint('capacity'),
		status: contentStatus('status').notNull().default('draft'),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('school_slot_templates_group_id_idx').on(t.groupId),
		index('school_slot_templates_status_weekday_idx').on(t.status, t.weekday),
		check('school_slot_templates_weekday', sql`${t.weekday} BETWEEN 0 AND 6`),
		check('school_slot_templates_duration', sql`${t.durationMinutes} >= 1`),
		check('school_slot_templates_capacity', sql`${t.capacity} IS NULL OR ${t.capacity} >= 1`)
	]
);

/** One concrete training session (from a template or a one-off). */
export const schoolSlots = pgTable(
	'school_slots',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		templateId: uuid('template_id').references(() => schoolSlotTemplates.id),
		groupId: uuid('group_id')
			.notNull()
			.references(() => schoolGroups.id),
		placeId: uuid('place_id')
			.notNull()
			.references(() => trainingPlaces.id),
		trainerUserId: uuid('trainer_user_id')
			.notNull()
			.references(() => users.id),
		startsAt: timestamp('starts_at', { withTimezone: true }).notNull(),
		endsAt: timestamp('ends_at', { withTimezone: true }).notNull(),
		kind: schoolSlotKind('kind').notNull().default('regular'),
		capacity: smallint('capacity'),
		cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
		/** Wave C: `weather` | `other` (validated in services). */
		cancelReason: text('cancel_reason'),
		rescheduledFromId: uuid('rescheduled_from_id').references((): AnyPgColumn => schoolSlots.id),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('school_slots_group_starts_at_idx').on(t.groupId, t.startsAt),
		index('school_slots_trainer_starts_at_idx').on(t.trainerUserId, t.startsAt),
		index('school_slots_template_id_idx').on(t.templateId),
		check('school_slots_ends_after_starts', sql`${t.endsAt} > ${t.startsAt}`),
		check('school_slots_capacity', sql`${t.capacity} IS NULL OR ${t.capacity} >= 1`)
	]
);

/** Pupil "I'll come" intent for a slot; cancel before start by setting `cancelled_at`. */
export const schoolAttendIntents = pgTable(
	'school_attend_intents',
	{
		id: uuid('id').primaryKey().defaultRandom(),
		userId: uuid('user_id')
			.notNull()
			.references(() => users.id),
		slotId: uuid('slot_id')
			.notNull()
			.references(() => schoolSlots.id),
		cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(t) => [
		index('school_attend_intents_slot_id_idx').on(t.slotId),
		index('school_attend_intents_user_id_idx').on(t.userId),
		uniqueIndex('school_attend_intents_live_key')
			.on(t.userId, t.slotId)
			.where(sql`${t.cancelledAt} IS NULL`)
	]
);
