import type { RecoverableError } from '../types';

// Translates raw getUserMedia DOMExceptions into the plain-language,
// always-actionable copy required by spec sections 7, 17, and 18.
// Never surface a bare error name/code to the user.

export function describeMediaError(error: unknown, kind: 'camera' | 'microphone'): RecoverableError {
  const name = error instanceof DOMException ? error.name : 'Unknown';
  const device = kind === 'camera' ? 'camera' : 'microphone';
  const verb = kind === 'camera' ? 'see' : 'hear';

  switch (name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return {
        title: `I couldn't ${verb} you.`,
        message: `Please allow ${device} access in your browser settings, then try again.`,
        actions: ['Try Again', kind === 'camera' ? 'Continue Without Camera' : 'Continue Without Singing Mode'],
      };
    case 'NotFoundError':
      return {
        title: `I can't find a ${device}.`,
        message: `Make sure a ${device} is plugged in and turned on, then try again.`,
        actions: ['Try Again', kind === 'camera' ? 'Continue Without Camera' : 'Continue Without Singing Mode'],
      };
    case 'NotReadableError':
      return {
        title: `Something else is using your ${device}.`,
        message: `Close any other app that might be using your ${device}, then try again.`,
        actions: ['Try Again'],
      };
    case 'OverconstrainedError':
      return {
        title: `Your ${device} doesn't support that setting.`,
        message: `Let's try a different ${device}.`,
        actions: ['Try Again', kind === 'camera' ? 'Choose Another Camera' : 'Choose Microphone'],
      };
    default:
      return {
        title: `I couldn't ${verb} you.`,
        message: `Something went wrong starting your ${device}. Let's try again.`,
        actions: ['Try Again', kind === 'camera' ? 'Continue Without Camera' : 'Continue Without Singing Mode'],
      };
  }
}
