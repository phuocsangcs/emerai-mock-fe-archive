// Background world: simulated crews accept, drive, choose a hospital and hand over on their own,
// so the dispatcher console stays alive. Interactive units and hospitals wait for real users.

import { acceptOrder, crewMemberIds, arriveHospital, arriveScene, assignPatient, chooseHospital, completeOrder, INTERACTIVE_HOSPITALS, INTERACTIVE_UNITS } from './actions'
import { movePositions } from './db'
import { currentSlot, shiftDate, slotStart } from '../../lib/time'
import { routeProgress } from './geo'
import type { Db } from './seed'
import { hospitalOptions } from './views'

const sec = (iso: string | null, now: number) => (iso ? (now - Date.parse(iso)) / 1000 : 0)

/** Advances the simulation. Returns true when something other than positions changed. */
export function simulate(db: Db, now = Date.now()) {
  let changed = movePositions(db, now)
  for (const o of db.orders) {
    const u = db.units.find((x) => x.id === o.unitId)
    if (!u || INTERACTIVE_UNITS.includes(u.code)) continue
    const lead = db.accounts.find((a) => a.id === db.crews.find((c) => c.id === u.crewId)?.doctorId)?.displayName ?? 'Kíp xe'
    const before = o.status
    // Every member of a simulated crew confirms after 12 s.
    if (o.status === 'SENT' && sec(o.createdAt, now) > 12) crewMemberIds(db, o).forEach((id) => acceptOrder(db, o, id))
    else if (o.status === 'EN_ROUTE' && o.route && routeProgress(o.route, now) >= 1) {
      arriveScene(db, o)
      assignPatient(db, o)
    } else if (o.status === 'ON_SCENE' && sec(o.arrivedAt, now) > 40) {
      const inc = db.incidents.find((i) => i.id === o.incidentId)!
      const best = hospitalOptions(db, inc, u.position)[0]
      if (best) chooseHospital(db, o, best.id, lead)
    } else if (o.status === 'TRANSPORTING' && o.route && routeProgress(o.route, now) >= 1) arriveHospital(db, o)
    else if (o.status === 'AT_HOSPITAL' && sec(o.atHospitalAt, now) > 20) completeOrder(db, o, 'HANDED_OVER', lead)
    if (o.status !== before) changed = true
  }
  // Simulated crews clock in when their unit is rostered for the current shift.
  const date = shiftDate(now)
  const slot = currentSlot(now)
  const roster = db.stationShifts.filter((s) => s.date === date && s.slot === slot).flatMap((s) => s.unitIds)
  for (const u of db.units) {
    if (!roster.includes(u.id) && u.code !== 'U-A') continue
    const c = db.crews.find((x) => x.id === u.crewId)
    for (const uid of [c?.doctorId, c?.nurseId, c?.driverId])
      if (uid && !db.clockIns.some((x) => x.userId === uid && x.date === date && x.slot === slot)) {
        db.clockIns.push({ userId: uid, date, slot, inAt: new Date(Math.min(now, slotStart(date, slot).getTime() + 3 * 60_000)).toISOString(), outAt: null, mode: 'ROSTERED' })
        changed = true
      }
  }
  // Hospitals that are not played by a user open notices after a short while.
  for (const n of db.notices)
    if (n.status === 'SENT' && !INTERACTIVE_HOSPITALS.includes(n.hospitalId) && sec(n.sentAt, now) > 15) {
      n.status = 'OPENED'
      n.openedAt = new Date(now).toISOString()
      changed = true
    }
  // Simulated stations check returning units by themselves (Trạm Q.10 does it on screen ST-08).
  for (const u of db.units)
    if (u.status === 'AWAITING_CHECK' && u.stationId !== 'st-q10' && sec(u.positionAt, now) > 25) {
      u.status = 'AVAILABLE'
      changed = true
    }
  return changed
}
