/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./src/**/*.{ts,tsx}'],
  theme: { extend: { colors: {
    primary: { DEFAULT: '#173B60', hover: '#102E4D' }, side: '#12263A', canvas: '#F5F7FA',
    ink: '#17212B', sub: '#64748B', line: '#E2E8F0', ok: '#15803D', warn: '#B45309', bad: '#B91C1C', info: '#2563EB' } } },
  plugins: [],
};
