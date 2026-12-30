import type { AppView, CallRecord, UserPublic } from '../types/sowchat';

export interface LocalContact {
  id: string;
  name: string;
  phone: string;
  isSowChat: boolean;
  user?: UserPublic;
}

export function normalizePhoneDigits(phone?: string): string {
  return (phone || '').replace(/\D/g, '');
}

/**
 * Splits contacts into two sections separated by a line:
 * 1) Contacts using SowChat (top)
 * 2) Mobile/saved contacts not on SowChat (bottom)
 */
export function partitionContacts(
  directoryUsers: UserPublic[],
  localContacts: LocalContact[],
  currentUid: string
): { sowChatContacts: UserPublic[]; otherContacts: LocalContact[] } {
  const sowChatContacts = directoryUsers.filter(
    (u) => u.uid !== currentUid && !u.isSuspended
  );
  const sowChatUids = new Set(sowChatContacts.map((u) => u.uid));
  const sowChatPhones = new Set(
    sowChatContacts.map((u) => normalizePhoneDigits(u.publicPhone)).filter(Boolean)
  );

  const otherContacts = localContacts.filter((lc) => {
    if (lc.user && sowChatUids.has(lc.user.uid)) return false;
    const digits = normalizePhoneDigits(lc.phone);
    if (digits && sowChatPhones.has(digits)) return false;
    return true;
  });

  return { sowChatContacts, otherContacts };
}

/**
 * Floating AI Assistant + square '+' menu must only appear on the Chats list screen
 * (never over Admin, Calls, Statuses, Settings, or an active conversation composer).
 */
export function shouldShowChatFloatingControls(view: AppView, hasActiveConv: boolean): boolean {
  return view === 'chats' && !hasActiveConv;
}

/**
 * Returns call IDs eligible for deletion by a participant from call history.
 */
export function getParticipantCallIds(calls: CallRecord[], currentUid: string): string[] {
  return calls
    .filter((c) => c.callerId === currentUid || c.calleeIds.includes(currentUid))
    .map((c) => c.id);
}
