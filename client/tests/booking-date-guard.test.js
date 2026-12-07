import { describe, it, expect } from 'vitest';
import { validateBookingForm, todayISO, hasErrors } from '../src/utils/validation';

function shiftISO(days) {
  const [year, month, day] = todayISO().split('-').map(Number);
  const date = new Date(year, month - 1, day + days);
  const pad = (value) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function validBookingForm(date) {
  return {
    roomId: 1,
    date,
    startTime: '08:00',
    endTime: '10:00',
    reason: 'اختبار حجز قاعة',
  };
}

describe('validateBookingForm - حارس التاريخ (S-13)', () => {
  it('يرفض تاريخ أمس برسالة منع واضحة', () => {
    const errors = validateBookingForm(validBookingForm(shiftISO(-1)));
    expect(errors.date).toBe('لا يمكن اختيار تاريخ سابق لليوم');
    expect(hasErrors(errors)).toBe(true);
  });

  it('يقبل تاريخ اليوم دون أي أخطاء', () => {
    const errors = validateBookingForm(validBookingForm(shiftISO(0)));
    expect(errors.date).toBeUndefined();
    expect(hasErrors(errors)).toBe(false);
  });

  it('يقبل تاريخ الغد دون أي أخطاء', () => {
    const errors = validateBookingForm(validBookingForm(shiftISO(1)));
    expect(errors.date).toBeUndefined();
    expect(hasErrors(errors)).toBe(false);
  });
});
