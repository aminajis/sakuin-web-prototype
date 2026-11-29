export function formatRupiah(value?: number | string | null): string {
  return `Rp ${Number(value || 0).toLocaleString('id-ID')}`;
}

export function formatTanggal(
  dateValue?: string | Date | null,
  withTime = false
): string {
  if (!dateValue) return '-';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return String(dateValue);
  const dateText = date.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  if (!withTime) return dateText;
  const timeText = date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${dateText}, ${timeText} WIB`;
}

export function formatTimeWIB(dateValue?: string | Date | null): string {
  if (!dateValue) return 'Baru';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return 'Baru';
  return `${date.toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  })} WIB`;
}
