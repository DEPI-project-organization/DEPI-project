// ===== FILE: client/src/components/ui/buttonStyles.js =====
// امسحي كل حاجة في الملف والصقي اللي تحت السطر ده كله

const BUTTON_VARIANTS = {
  primary: 'btn-glow bg-primary text-white hover:bg-primary-hover',
  secondary: 'border border-line bg-surface text-content hover:border-primary hover:text-primary',
};

export function buttonClassName(variant = 'primary', className = '') {
  return `rounded-control px-6 py-3 text-sm font-bold transition-all disabled:pointer-events-none disabled:opacity-60 ${BUTTON_VARIANTS[variant]} ${className}`;
}
