import { db } from '../db/db';
import { LOCKED_PLAN, PLAN_FEATURES } from '../config/planFeatures';

const PLAN_RECORD_ID = 1;
const DEFAULT_PLAN = 'PRO';

export async function initializePlan() {
  if (LOCKED_PLAN) {
    await db.plans.put({ id: PLAN_RECORD_ID, plan: LOCKED_PLAN });
    return LOCKED_PLAN;
  }
  const saved = await db.plans.get(PLAN_RECORD_ID);
  if (saved && PLAN_FEATURES[saved.plan]) return saved.plan;
  await db.plans.put({ id: PLAN_RECORD_ID, plan: DEFAULT_PLAN });
  return DEFAULT_PLAN;
}

export async function saveActivePlan(plan) {
  if (LOCKED_PLAN) throw new Error(`Paket dikunci ke ${LOCKED_PLAN}.`);
  if (!PLAN_FEATURES[plan]) throw new Error('Tingkatan paket tidak valid.');
  await db.plans.put({ id: PLAN_RECORD_ID, plan });
  return plan;
}
