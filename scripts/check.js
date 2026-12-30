// Check files in a clean clone using only the Node.js standard library.
import {execFileSync} from 'node:child_process'
import {existsSync, readFileSync, readdirSync} from 'node:fs'
import {dirname, extname, join, relative, resolve} from 'node:path'
import {fileURLToPath} from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const errors = []

// Follow source directories only. Local tests and editor files are optional.
function* files(directory) {
  for (const entry of readdirSync(directory, {withFileTypes: true})) {
    const path = join(directory, entry.name)
    if (entry.isDirectory()) yield* files(path)
    else if (entry.isFile()) yield path
  }
}

// Resolve references from the file containing them, just as a browser would.
function checkLinks(file, text, pattern) {
  for (const [, target] of text.matchAll(pattern)) {
    if (/^(?:[a-z]+:|#)/i.test(target)) continue
    const path = resolve(dirname(file), target.split(/[?#]/)[0])
    if (!existsSync(path)) errors.push(relative(root, file) + ' links to missing ' + target)
  }
}

// Parse modules without executing browser code or starting the HTTP server.
function check(file) {
  const type = extname(file)
  if (!['.js', '.css', '.html', '.md'].includes(type)) return
  const text = readFileSync(file, 'utf8')
  if (type === '.js') {
    execFileSync(process.execPath, ['--check', file], {stdio: 'inherit'})
    checkLinks(file, text, /\bfrom\s+['"](\.{1,2}\/[^'"]+)['"]/g)
    checkLinks(file, text, /new URL\(['"]([^'"]+)['"],\s*import\.meta\.url\)/g)
  }
  if (type === '.css') checkLinks(file, text, /url\(['"]?([^'")]+)['"]?\)/g)
  if (type === '.md') checkLinks(file, text, /\]\(([^)]+)\)/g)
  if (type === '.html' || type === '.md') checkLinks(file, text, /(?:src|href)="([^"]+)"/g)
}

check(join(root, 'README.md'))
for (const directory of ['server', 'scripts', 'src', 'docs']) {
  for (const file of files(join(root, directory))) check(file)
}

if (errors.length) {
  console.error(errors.join('\n'))
  process.exitCode = 1
} else {
  console.log('JavaScript syntax and local file references passed.')
}
