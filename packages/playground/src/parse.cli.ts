// The server's compiler, for the tests, which run in the browser's conditions, where satteri can't parse:
// reads a page on stdin, writes what it compiles to as JSON.
import { compilePageSource } from './compile.server'

process.stdout.write(JSON.stringify(compilePageSource(await Bun.stdin.text())))
