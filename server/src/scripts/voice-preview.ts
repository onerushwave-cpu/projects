/**
 * Renders a line in your configured voice so you can hear it before dialing anyone.
 * Writes an mp3 you can play locally, and also lists the voices on the account.
 *
 *   npm run voice:preview
 *   npm run voice:preview -- "Hi Marcia, calling from IrieAuto about your Probox."
 */
import { writeFileSync } from 'node:fs'
import { DEFAULT_SCRIPT } from '../campaign.js'
import { openingLine } from '../compliance.js'
import { config, features } from '../config.js'
import { listVoices, synthesizeOnce } from '../voice/tts.js'

async function main() {
  if (!features.tts) {
    console.error('Set ELEVENLABS_API_KEY and ELEVENLABS_VOICE_ID in server/.env first.')
    process.exit(1)
  }

  const voices = await listVoices()
  console.log('\nVoices on this account:')
  for (const v of voices) {
    const marker = v.voiceId === config.tts.voiceId ? ' <- in use' : ''
    console.log(`  ${v.voiceId}  ${v.name}${v.category ? ` (${v.category})` : ''}${marker}`)
  }

  const text = process.argv.slice(2).join(' ') || openingLine(DEFAULT_SCRIPT.opener.replace('{name}', 'Marcia'))
  console.log(`\nSynthesising: "${text}"`)

  // Full-band mp3 for listening; live calls use ulaw_8000 straight to the phone line.
  const audio = await synthesizeOnce(text, 'mp3_44100_128')
  const out = 'voice-preview.mp3'
  writeFileSync(out, audio)
  console.log(`Wrote ${out} (${(audio.length / 1024).toFixed(0)} KB)\n`)
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err)
  process.exit(1)
})
