import { pgEnum } from 'drizzle-orm/pg-core';

export const userRole = pgEnum('user_role', ['member', 'editor', 'moderator', 'admin']);
export const userStatus = pgEnum('user_status', ['active', 'blocked']);
export const membershipLevel = pgEnum('membership_level', ['novice', 'advanced', 'pro']);
export const contentStatus = pgEnum('content_status', ['draft', 'published', 'archived']);
export const eventStatus = pgEnum('event_status', [
	'draft',
	'published',
	'finished',
	'cancelled',
	'archived'
]);
export const discipline = pgEnum('discipline', ['speed', 'style', 'tricking', 'freerun', 'other']);
export const heroType = pgEnum('hero_type', ['event', 'presentation', 'video', 'person', 'custom']);
export const membershipStatus = pgEnum('membership_status', [
	'pending',
	'active',
	'expired',
	'cancelled'
]);
export const paymentKind = pgEnum('payment_kind', [
	'membership',
	'donation',
	'event_fee',
	'school_package'
]);
export const paymentStatus = pgEnum('payment_status', [
	'pending',
	'paid',
	'failed',
	'cancelled',
	'refunded'
]);
export const pointsReason = pgEnum('points_reason', [
	'certificate',
	'event_registration',
	'event_participation',
	'event_place',
	'video',
	'manual',
	'shop_order',
	'shop_refund',
	'reversal',
	'volunteer_participation',
	'volunteer_report'
]);
export const registrationStatus = pgEnum('registration_status', [
	'registered',
	'pending_payment',
	'waitlist',
	'cancelled',
	'attended',
	'no_show'
]);
export const staffKind = pgEnum('staff_kind', ['trainer', 'judge']);
export const certificateKind = pgEnum('certificate_kind', ['level', 'trainer', 'judge']);
export const certificateStatus = pgEnum('certificate_status', ['active', 'expired', 'revoked']);
export const examKind = pgEnum('exam_kind', ['level_advanced', 'level_pro', 'trainer', 'judge']);
export const examResult = pgEnum('exam_result', ['scheduled', 'passed', 'failed', 'cancelled']);
export const examApplicationStatus = pgEnum('exam_application_status', [
	'pending',
	'approved',
	'rejected'
]);
export const videoStatus = pgEnum('video_status', ['pending', 'approved', 'rejected']);
export const orderStatus = pgEnum('order_status', [
	'new',
	'confirmed',
	'shipped',
	'delivered',
	'cancelled'
]);
export const consentKind = pgEnum('consent_kind', ['parental', 'medical', 'privacy']);
export const consentStatus = pgEnum('consent_status', [
	'pending',
	'approved',
	'rejected',
	'expired'
]);
export const trainingAccessStatus = pgEnum('training_access_status', [
	'pending',
	'approved',
	'rejected',
	'revoked'
]);
export const practiceStatus = pgEnum('practice_status', ['pending', 'approved', 'rejected']);
export const volunteerCardStatus = pgEnum('volunteer_card_status', [
	'pending',
	'active',
	'rejected',
	'revoked'
]);
export const perkKind = pgEnum('perk_kind', ['reusable', 'single']);
export const volunteerRequestStatus = pgEnum('volunteer_request_status', [
	'draft',
	'open',
	'finished',
	'cancelled'
]);
export const volunteerAnswer = pgEnum('volunteer_answer', [
	'invited',
	'accepted',
	'declined',
	'expired',
	'excused',
	'attended',
	'no_show'
]);
export const schoolProductKind = pgEnum('school_product_kind', ['single', 'package']);
export const schoolPackageStatus = pgEnum('school_package_status', [
	'pending',
	'active',
	'exhausted',
	'expired',
	'cancelled'
]);
export const schoolSlotKind = pgEnum('school_slot_kind', ['regular', 'open_free']);
export const schoolLedgerType = pgEnum('school_ledger_type', [
	'package_purchase',
	'payment_confirmed',
	'package_cancelled',
	'session_scan',
	'session_manual',
	'session_return',
	'package_burn',
	'trial_issued',
	'trial_consumed',
	'open_free_attend',
	'attend_repeat',
	'reversal',
	'package_freeze',
	'package_unfreeze',
	'package_extend_manual',
	'package_extend_weather'
]);
export const schoolPayoutStatus = pgEnum('school_payout_status', [
	'draft',
	'confirmed',
	'paid',
	'cancelled'
]);
