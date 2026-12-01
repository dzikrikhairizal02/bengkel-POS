const basicFeatures = {
  cashier: true,
  serviceQueue: true,
  itemCatalog: true,
  stockOpname: true,
  invoice: true,
  mechanicCommission: true,
};

export const PLAN_LEVELS = ['BASIC', 'PRO', 'ENTERPRISE'];

const configuredLockedPlan = (import.meta.env.VITE_LOCKED_PLAN || '').trim().toUpperCase();
if (configuredLockedPlan && !PLAN_LEVELS.includes(configuredLockedPlan)) {
  throw new Error(`VITE_LOCKED_PLAN tidak valid: ${configuredLockedPlan}`);
}

export const LOCKED_PLAN = configuredLockedPlan || null;

export const PLAN_FEATURES = {
  BASIC: {
    ...basicFeatures,
    vehicleInspection: false,
    shiftClosing: false,
    supplierPO: false,
    onlineBooking: false,
    multiBranch: false,
  },
  PRO: {
    ...basicFeatures,
    vehicleInspection: true,
    shiftClosing: true,
    supplierPO: true,
    onlineBooking: false,
    multiBranch: false,
  },
  ENTERPRISE: {
    ...basicFeatures,
    vehicleInspection: true,
    shiftClosing: true,
    supplierPO: true,
    onlineBooking: true,
    multiBranch: true,
  },
};

export function hasPlanFeature(plan, feature) {
  return PLAN_FEATURES[LOCKED_PLAN || plan]?.[feature] === true;
}
