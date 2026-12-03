/**
 * The largest webhook or platform-event body accepted (Stripe, PayPal and
 * platform events stay far below it); anything larger is refused before its
 * signature or contents are read.
 */
export const MAX_WEBHOOK_BODY_BYTES = 256 * 1024;
