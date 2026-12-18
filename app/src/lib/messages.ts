import type { CheckInResult } from './types';

// Plain-English text for every outcome the server can return.
export function describeCheckIn(r: CheckInResult): { title: string; body: string } {
  switch (r.status) {
    case 'accepted':
      return {
        title: `+${r.xp_awarded} XP`,
        body: [
          r.new_county ? 'New county stamp!' : null,
          r.new_badges.length ? `Badge unlocked: ${r.new_badges.join(', ')}` : null,
        ]
          .filter(Boolean)
          .join('\n') || 'Checked in. Nice one!',
      };
    case 'pending':
      return {
        title: 'Saved for review',
        body: 'That was a long way since your last check-in, so we\'ll double-check it. Your XP is added once it\'s approved.',
      };
    case 'already_completed':
      return { title: 'Already done', body: 'You\'ve already completed this challenge.' };
    case 'rejected':
      return { title: 'Not quite', body: rejectionText(r) };
  }
}

function rejectionText(r: CheckInResult): string {
  switch (r.reason) {
    case 'too_far':
      return `You look to be about ${Math.round(r.distance_m ?? 0)} m away. Get a bit closer and try again.`;
    case 'poor_accuracy':
      return 'Your GPS signal is weak. Step outside or wait a few seconds and try again.';
    case 'mock_location':
      return 'Your phone is reporting a simulated location, so we can\'t check you in.';
    case 'photo_required':
      return 'This challenge needs a photo.';
    default:
      return 'Check-in failed. Please try again.';
  }
}

// Errors raised by the database functions (see check_in in the migrations).
export function describeError(message: string): string {
  if (message.includes('rate_limited')) return 'Too many attempts. Wait a few minutes and try again.';
  if (message.includes('place_not_active')) return 'This place isn\'t available right now.';
  if (message.includes('challenge_not_active')) return 'This challenge isn\'t running right now.';
  if (message.includes('not_authenticated')) return 'Please sign in first.';
  if (message.includes('code_not_found')) return 'No one has that friend code.';
  if (message.includes('cannot_add_self')) return 'That\'s your own code!';
  return message;
}
