/**
 * Dry run against your Google Sheet: proves the service account can read it,
 * shows how each column was interpreted, and lists rows that would be skipped.
 *
 *   npm run sheet:check
 */
import { config, features } from '../config.js'
import { checkCallable } from '../compliance.js'
import { describeSheet, readLeads } from '../sheets.js'
import { maskPhone } from '../phone.js'

async function main() {
  if (!features.sheets) {
    console.error('Sheets is not configured. Set GOOGLE_SERVICE_ACCOUNT_JSON and SHEET_ID in server/.env')
    process.exit(1)
  }

  const meta = await describeSheet()
  console.log(`\nSpreadsheet: ${meta.title}`)
  console.log(`Tabs:        ${meta.tabs.join(', ')}`)
  console.log(`Reading tab: ${config.sheets.tabName}\n`)

  const { leads, headers, rejected } = await readLeads()
  console.log(`Headers found: ${headers.join(' | ')}\n`)
  console.log(`Dialable leads: ${leads.length}`)
  console.log(`Skipped rows:   ${rejected.length}\n`)

  for (const lead of leads.slice(0, 10)) {
    const verdict = checkCallable(lead)
    console.log(
      `  row ${String(lead.rowNumber).padStart(3)}  ${lead.name.padEnd(24).slice(0, 24)}  ${maskPhone(lead.phone).padEnd(18)}  ${lead.timezone.padEnd(20)}  ${
        verdict.ok ? 'callable now' : `holding: ${verdict.reason}`
      }`,
    )
  }
  if (leads.length > 10) console.log(`  ... and ${leads.length - 10} more`)

  if (rejected.length) {
    console.log('\nRows the dialer will skip:')
    for (const row of rejected.slice(0, 20)) {
      console.log(`  row ${String(row.rowNumber).padStart(3)}  ${row.name.padEnd(24).slice(0, 24)}  ${row.reason}`)
    }
  }
  console.log('')
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
