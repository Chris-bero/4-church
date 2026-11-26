import type { Servant } from '../types';

/**
 * Formats an Egyptian phone number into the clean international digits format
 * expected by https://wa.me/{number} (e.g., "01224567890" -> "201224567890").
 * Returns null if the number has too few digits to be valid.
 */
export function formatEgyptianWhatsAppNumber(phone: string): string | null {
  const digits = phone.replace(/\D/g, '');
  if (digits.length < 10) return null;

  if (digits.startsWith('0020')) {
    return digits.slice(2); // "201..."
  }
  if (digits.startsWith('20') && digits.length >= 12) {
    return digits;
  }
  if (digits.startsWith('0')) {
    return `2${digits}`; // "01..." -> "201..."
  }
  if (digits.startsWith('1') && digits.length === 10) {
    return `20${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string | null {
  const formatted = formatEgyptianWhatsAppNumber(phone);
  if (!formatted) return null;
  return `https://wa.me/${formatted}?text=${encodeURIComponent(message)}`;
}

/**
 * Template 1: Warm Arabic Visitation Reminder for the servant.
 */
export function buildVisitationReminderMessage(servant: Servant): string {
  return `سلام ونعمة يا ${servant.name} 🌿\nربنا يبارك تعبك وخدمتك في رابعة ابتدائي.\nتذكير بمحبة للاطمئنان على افتقاد مخدومي الفصل هذا الأسبوع، ولو محتاج أي مساعدة بلغني فوراً. ربنا معاك.`;
}

/**
 * Template 2: Warm Arabic Check-in / Encouragement message for a servant who missed 2+ consecutive weeks.
 */
export function buildEncouragementCheckInMessage(
  servant: Servant,
  reason: 'service' | 'liturgy' | 'prep' | 'visitation' | 'general' = 'general'
): string {
  if (reason === 'visitation') {
    return `سلام ونعمة يا ${servant.name} 🌿\nربنا يبارك خدمتك في رابعة ابتدائي. لاحظنا إن الافتقاد لم يُسجّل خلال الأسبوعين اللي فاتوا، حبيت أطمن عليك ولو محتاج أي مساعدة في متابعة الأولاد بلغني فوراً.`;
  }
  if (reason === 'prep') {
    return `سلام ونعمة يا ${servant.name} 🌿\nربنا يقويك ويبارك خدمتك في رابعة ابتدائي. لاحظنا إن تحضير الدرس فاتك الأسبوعين اللي فاتوا، حبيت أطمن لو محتاج أي مساعدة في منهج رابعة أو لو فيه ظروف مشغلاك الأيام دي.`;
  }
  if (reason === 'liturgy') {
    return `سلام ونعمة يا ${servant.name} 🌿\nوحشتنا في القداس الأسبوعين اللي فاتوا! حبيت أطمن عليك وعلى أخبارك، ربنا يقويك ويبارك خدمتك في رابعة ابتدائي.`;
  }
  return `سلام ونعمة يا ${servant.name} 🌿\nافتقدناك جداً في خدمة رابعة ابتدائي الأسبوعين اللي فاتوا! حبيت أطمن عليك وعلى أخبارك، يا رب تكون بخير وصحة. لو فيه أي ظروف أو محتاج نساعدك في الفصل بلغني.`;
}
