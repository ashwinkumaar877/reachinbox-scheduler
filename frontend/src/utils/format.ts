export function formatDate(dateStr: string | undefined): string {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatStatus(status: string): string {
  return status.charAt(0).toUpperCase() + status.slice(1);
}

export function getStatusColor(status: string): string {
  switch (status) {
    case 'sent': return 'text-green-700 bg-green-100';
    case 'failed': return 'text-red-700 bg-red-100';
    case 'processing': return 'text-yellow-700 bg-yellow-100';
    case 'scheduled': return 'text-blue-700 bg-blue-100';
    default: return 'text-gray-700 bg-gray-100';
  }
}

export function parseCSVEmails(content: string): string[] {
  // Support comma-separated, newline-separated, or semicolon-separated
  return content
    .split(/[,\n;\r]+/)
    .map((e) => e.trim())
    .filter((e) => e.length > 0);
}

export function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}
