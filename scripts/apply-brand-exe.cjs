/**
 * Applies the fork's icon and version metadata to the packaged Windows executable.
 *
 * electron-builder normally does this with its bundled rcedit, but that tool ships inside
 * the winCodeSign archive, whose extraction fails on Windows hosts without symlink
 * privileges. This script uses a standalone rcedit instead and is safe to re-run.
 */
const { spawnSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const root = path.join(__dirname, '..')
const exe = process.argv[2] || path.join(root, 'release', 'build', 'win-unpacked', 'Chatbox Mine.exe')
const icon = path.join(root, 'assets', 'icon.ico')
const toolDir = path.join(root, '.cache', 'rcedit')
const tool = path.join(toolDir, 'rcedit-x64.exe')
const downloadUrl = 'https://github.com/electron/rcedit/releases/download/v2.0.0/rcedit-x64.exe'

async function ensureTool() {
  if (fs.existsSync(tool)) return
  fs.mkdirSync(toolDir, { recursive: true })
  console.log('[brand-exe] downloading rcedit')
  const response = await fetch(downloadUrl)
  if (!response.ok) throw new Error(`download failed: ${response.status}`)
  fs.writeFileSync(tool, Buffer.from(await response.arrayBuffer()))
}

async function main() {
  if (!fs.existsSync(exe)) throw new Error(`executable not found: ${exe}`)
  if (!fs.existsSync(icon)) throw new Error(`icon not found: ${icon}`)
  await ensureTool()
  const version = JSON.parse(fs.readFileSync(path.join(root, 'release', 'app', 'package.json'), 'utf8')).version
  const result = spawnSync(tool, [
    exe,
    '--set-icon', icon,
    '--set-version-string', 'ProductName', 'Chatbox Mine',
    '--set-version-string', 'FileDescription', 'Chatbox Mine',
    '--set-version-string', 'CompanyName', 'Chatbox Mine contributors',
    '--set-version-string', 'LegalCopyright', 'GPL-3.0',
    '--set-file-version', version,
    '--set-product-version', version,
  ], { stdio: 'inherit' })
  if (result.status !== 0) throw new Error(`rcedit exited with ${result.status}`)
  console.log(`[brand-exe] applied icon and metadata to ${exe}`)
}

main().catch((error) => { console.error(error); process.exit(1) })
