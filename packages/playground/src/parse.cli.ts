// The server's parser, for the tests, which run in the browser's conditions, where satteri can't parse:
// reads a page on stdin, writes its tree as JSON.
import { parsePageSource } from './parse.server'

process.stdout.write(JSON.stringify(parsePageSource(await Bun.stdin.text())))
