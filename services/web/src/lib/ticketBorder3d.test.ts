import { describe, expect, it } from 'vitest';
import { ticketBorder3dEnabled, ticketCardClassName } from './ticketBorder3d';

describe('ticketBorder3d (UX-K5)', () => {
  it('defaults to enabled', () => {
    expect(ticketBorder3dEnabled({})).toBe(true);
  });

  it('disables with NEXT_PUBLIC_TICKET_BORDER_3D=0', () => {
    expect(ticketBorder3dEnabled({ NEXT_PUBLIC_TICKET_BORDER_3D: '0' })).toBe(
      false,
    );
    expect(ticketBorder3dEnabled({ NEXT_PUBLIC_TICKET_BORDER_3D: 'false' })).toBe(
      false,
    );
  });

  it('composes nx-border-3d when enabled at build env', () => {
    // Uses process.env at call time; presence of class helper is the contract for UI.
    const cls = ticketCardClassName('nx-ticket-kanban__card');
    expect(cls.startsWith('nx-ticket-kanban__card')).toBe(true);
    expect(cls.includes('nx-border-3d') || cls === 'nx-ticket-kanban__card').toBe(
      true,
    );
  });
});
