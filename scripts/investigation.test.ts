import {
  REQUIRED_FIELDS,
  isCaseValid,
  nextCaseId,
  todayIso,
  validateCase,
} from '../src/features/investigation/validation'
import {
  CRIME_TYPE_LABEL,
  WITNESS_RELATIONSHIP_LABEL,
  caseReference,
  witnessLine,
} from '../src/features/investigation/types'
import type { CaseDraft, CaseRecord } from '../src/features/investigation/types'

/* ============================================================================
   Case registration checks.

   The gate in front of the whole reconstruction workflow. If this lets an
   incomplete case through, a likeness ends up filed against nothing.
   ========================================================================= */

let failures = 0
let checks = 0

function check(label: string, actual: unknown, expected: unknown) {
  checks += 1
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a !== e) {
    failures += 1
    console.error(`  FAIL  ${label}\n        expected ${e}\n        actual   ${a}`)
  }
}

function group(name: string, run: () => void) {
  console.log(`\n${name}`)
  run()
}

const NOW = new Date('2026-07-27T10:30:00')

const complete = (overrides: Partial<CaseDraft> = {}): CaseDraft => ({
  firNumber: '',
  title: 'Armed robbery at Sector 14 market',
  crimeType: 'robbery',
  incidentDate: '2026-07-26',
  incidentTime: '21:40',
  location: 'Sector 14 market, east gate',
  policeStation: 'Central Investigation Bureau',
  witnessName: 'Meera Iyer',
  witnessRelationship: 'eyewitness',
  notes: '',
  ...overrides,
})

/* -------------------------------------------------------------------------- */

group('a complete registration passes', () => {
  check('no errors', validateCase(complete(), NOW), {})
  check('is valid', isCaseValid(complete(), NOW), true)
  check('optional fields stay optional', validateCase(complete({ firNumber: '', notes: '' }), NOW), {})
})

group('every required field is enforced', () => {
  const blank: Record<string, unknown> = {
    title: '',
    crimeType: '',
    incidentDate: '',
    incidentTime: '',
    location: '',
    policeStation: '',
    witnessName: '',
    witnessRelationship: '',
  }

  for (const field of REQUIRED_FIELDS) {
    const draft = complete({ [field]: blank[field] } as Partial<CaseDraft>)
    const errors = validateCase(draft, NOW)
    check(`${field} is required`, Boolean(errors[field]), true)
  }
})

group('an empty form reports every required field at once', () => {
  const empty = complete({
    title: '',
    crimeType: '' as CaseDraft['crimeType'],
    incidentDate: '',
    incidentTime: '',
    location: '',
    policeStation: '',
    witnessName: '',
    witnessRelationship: '' as CaseDraft['witnessRelationship'],
  })

  const errors = validateCase(empty, NOW)
  // The officer should see all of them, not be walked through one at a time.
  check('all reported', Object.keys(errors).sort(), [...REQUIRED_FIELDS].sort())
})

group('field rules', () => {
  check(
    'title must be substantial',
    Boolean(validateCase(complete({ title: 'ab' }), NOW).title),
    true,
  )
  check(
    'whitespace is not a title',
    Boolean(validateCase(complete({ title: '   ' }), NOW).title),
    true,
  )
  check(
    'a future incident date is rejected',
    Boolean(validateCase(complete({ incidentDate: '2026-07-28' }), NOW).incidentDate),
    true,
  )
  check(
    'today is accepted',
    validateCase(complete({ incidentDate: todayIso(NOW) }), NOW).incidentDate,
    undefined,
  )
  check(
    'a malformed date is rejected',
    Boolean(validateCase(complete({ incidentDate: '26/07/2026' }), NOW).incidentDate),
    true,
  )
  check(
    'a malformed time is rejected',
    Boolean(validateCase(complete({ incidentTime: '9pm' }), NOW).incidentTime),
    true,
  )
})

group('anonymous witnesses', () => {
  // An anonymous account has no name to record, so the field must relax.
  const anonymous = complete({ witnessName: '', witnessRelationship: 'anonymous' })
  check('name not required when anonymous', validateCase(anonymous, NOW).witnessName, undefined)
  check('registration is valid', isCaseValid(anonymous, NOW), true)

  const named = complete({ witnessName: '', witnessRelationship: 'eyewitness' })
  check('name still required otherwise', Boolean(validateCase(named, NOW).witnessName), true)
})

group('case identifiers', () => {
  check('first of the year', nextCaseId([], NOW), 'CASE-2026-0001')
  check('continues the sequence', nextCaseId(['CASE-2026-0001'], NOW), 'CASE-2026-0002')
  check(
    'takes the highest, not the count',
    nextCaseId(['CASE-2026-0001', 'CASE-2026-0009'], NOW),
    'CASE-2026-0010',
  )
  check('ignores other years', nextCaseId(['CASE-2025-0042'], NOW), 'CASE-2026-0001')
  check('ignores malformed entries', nextCaseId(['CASE-2026-oops'], NOW), 'CASE-2026-0001')
  check('pads to four digits', nextCaseId(['CASE-2026-0099'], NOW), 'CASE-2026-0100')
})

group('how a case is referenced on records', () => {
  const record = (overrides: Partial<CaseRecord> = {}): CaseRecord => ({
    ...complete(),
    caseId: 'CASE-2026-0007',
    investigatingOfficer: 'Inspector Rajesh Sharma',
    officerBadgeId: 'MH-4821',
    registeredAt: NOW.getTime(),
    ...overrides,
  })

  check('prefers the FIR number', caseReference(record({ firNumber: 'FIR-2291/26' })), 'FIR-2291/26')
  check('falls back to the case id', caseReference(record({ firNumber: '' })), 'CASE-2026-0007')
  check('ignores a blank FIR', caseReference(record({ firNumber: '   ' })), 'CASE-2026-0007')

  check(
    'witness line names the relationship',
    witnessLine(record({ witnessName: 'Meera Iyer', witnessRelationship: 'victim' })),
    'Meera Iyer (Victim)',
  )
  check(
    'anonymous witness has no name attached',
    witnessLine(record({ witnessName: '', witnessRelationship: 'anonymous' })),
    'Anonymous witness',
  )
})

group('option lists are complete and labelled', () => {
  check('eight crime types', Object.keys(CRIME_TYPE_LABEL).length, 8)
  check('six witness relationships', Object.keys(WITNESS_RELATIONSHIP_LABEL).length, 6)
  check(
    'every crime type has a label',
    Object.values(CRIME_TYPE_LABEL).every((label) => label.length > 0),
    true,
  )
  check(
    'every relationship has a label',
    Object.values(WITNESS_RELATIONSHIP_LABEL).every((label) => label.length > 0),
    true,
  )
})

group('no long dashes in officer-facing copy', () => {
  // Written as escapes so this file does not itself contain what it forbids:
  // figure dash, en dash, em dash, horizontal bar, minus sign.
  const longDash = /[\u2012\u2013\u2014\u2015\u2212]/
  const copy = [
    ...Object.values(CRIME_TYPE_LABEL),
    ...Object.values(WITNESS_RELATIONSHIP_LABEL),
    ...Object.values(validateCase(complete({ title: '' }), NOW)),
  ]
  check('all clean', copy.some((line) => longDash.test(String(line))), false)
})

/* -------------------------------------------------------------------------- */

console.log(`\n${checks - failures}/${checks} checks passed`)

if (failures > 0) {
  console.error(`\n${failures} check(s) failed.`)
  process.exit(1)
}
