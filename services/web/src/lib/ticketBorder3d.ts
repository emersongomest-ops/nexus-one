/**
 * UX-K5 — ticket / kanban card corner-weighted border prototype.
 * Default on; set NEXT_PUBLIC_TICKET_BORDER_3D=0 to disable.
 */
export function ticketBorder3dEnabled(
  env: Record<string, string | undefined> = typeof process !== 'undefined'
    ? process.env
    : {},
): boolean {
  const raw = (env.NEXT_PUBLIC_TICKET_BORDER_3D ?? '1').trim().toLowerCase();
  return raw !== '0' && raw !== 'false' && raw !== 'off';
}

export function ticketCardClassName(base: string): string {
  return ticketBorder3dEnabled() ? `${base} nx-border-3d` : base;
}
