export const formatINR = (amount) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2 }).format(amount || 0);

export const formatDate = (isoString) => {
  const date = new Date(isoString);
  return date.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

export const formatShortDate = (isoString) =>
  new Date(isoString).toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
  });

export const formatMonth = (dateLike) =>
  new Date(dateLike).toLocaleDateString('en-IN', {
    month: 'short',
  });

export const formatRelativeGreeting = (name = 'Ayush') => {
  const hour = new Date().getHours();
  const firstName = name.split(' ')[0];
  if (hour < 12) return `Good Morning, ${firstName}`;
  if (hour < 17) return `Good Afternoon, ${firstName}`;
  return `Good Evening, ${firstName}`;
};
