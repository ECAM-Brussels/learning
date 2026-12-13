import { noop } from 'es-toolkit'
import type { Options } from '.'
import type { Input, Transport } from '../types'
import type { compile } from './compile'
import { createRuntime, type Done, type Message, type Request } from './frame'

const runtime = createRuntime.toString().replace(/<\/script/gi, '<\\/script')

// The frame names the page's origin, so that its messages reach only this page,
// and hands it the port it takes requests from: the page can't name the frame's origin, opaque in the sandbox.
const page = (html: string) =>
  `<!doctype html><html><head><meta charset="utf-8">` +
  `<style>body{margin:8px;font-family:system-ui,sans-serif}</style>` +
  // Written as text, `import()` is left alone by bundlers, and loads modules from the frame.
  `<script>(${runtime})(window, new Function('url', 'return import(url)')).listen(${JSON.stringify(location.origin)})</script>` +
  `</head><body>${html}</body></html>`

const hidden =
  'position:fixed;left:-10000px;top:0;width:800px;height:600px;border:0;visibility:hidden'

/** The tallest a preview grows before it scrolls, in pixels. */
const MAX_HEIGHT = 600

/** What the frame needs to run compiled code. */
export function createRequest(
  { id, code, options = {} }: Input<Options>,
  compiled: Extract<ReturnType<typeof compile>, { code: string }>,
  timeoutError: (milliseconds: number) => string,
): Request {
  const timeout = (options.timeout ?? 10) * 1000
  return {
    id,
    code: compiled.code,
    imports: compiled.imports,
    source: code,
    stdin: options.stdin ?? [],
    timeout,
    timeoutError: timeoutError(timeout),
    ...(options.test ? { test: true } : {}),
    ...(options.query ? { query: options.query } : {}),
    ...(options.preview ? { preview: true } : {}),
    ...(options.actions ? { actions: options.actions } : {}),
    ...(options.history ? { history: true } : {}),
    ...(options.api
      ? {
          api: {
            source: options.api.create.toString(),
            // Run by the student, the server takes its time, so that loading states show;
            // a component's checks answer its calls themselves.
            delay: options.preview ? (options.api.delay ?? 600) : 0,
            hold: Boolean(options.test && options.framework),
          },
        }
      : {}),
  }
}

/**
 * Runs each code in a new iframe, `sandbox="allow-scripts allow-forms"`:
 * the code can't reach the page, its cookies or its storage, and each run starts from a blank page.
 * With `preview`, the iframe is shown there once the code puts something in its page, and stays until the next run;
 * otherwise it is hidden, and removed once the run is over.
 * The frame stops code that runs too long itself (`compile` adds the checks);
 * should it not answer, the iframe is removed shortly after.
 */
export function createFrameTransport(
  timeoutError: (milliseconds: number) => string,
): Transport<Options, Done> {
  // A preview keeps its iframe's listener, for its size, until the next run there.
  const previews = new WeakMap<HTMLElement, () => void>()

  return (input, onOutput) => {
    const { id } = input
    const options = input.options ?? {}
    // Set when the run is stopped, while it compiles: `as boolean` keeps TypeScript from taking it as always false.
    let stopped = false as boolean
    let fallback: ReturnType<typeof setTimeout> | undefined
    let remove = noop
    onOutput({ id, status: 'loading' })

    void (async () => {
      const { compile } = await import('./compile')
      let solid
      if (options.framework === 'solid') {
        try {
          solid = await (await import('./solid')).loadSolidCompiler()
        } catch (error) {
          onOutput({
            id,
            status: 'done',
            stdout: '',
            error: `Le compilateur de Solid ne peut pas être chargé (${String(error)})`,
          })
          return
        }
      }
      if (stopped) return
      const compiled = compile(input.code, options.lang, {
        framework: options.framework,
        root: options.root,
        solid,
      })
      if ('error' in compiled) {
        onOutput({ id, status: 'done', error: compiled.error, stdout: '' })
        return
      }
      const request = createRequest(input, compiled, timeoutError)
      const { timeout } = request

      const iframe = document.createElement('iframe')
      // Forms submit, so that their `submit` event fires: the frame's origin stays opaque all the same.
      iframe.sandbox.add('allow-scripts', 'allow-forms')
      iframe.title = 'Page du code'
      iframe.srcdoc = page(options.html ?? '')
      const { preview } = options

      const listener = (event: MessageEvent<Message>) => {
        // The sandbox gives the frame an opaque origin, which its messages carry as "null".
        if (event.source !== iframe.contentWindow || event.origin !== 'null') return
        const message = event.data
        if (message.status === 'ready') {
          event.ports[0]?.postMessage(request)
        } else if (message.status === 'size') {
          iframe.hidden = message.empty
          iframe.style.height = `${Math.min(message.height, MAX_HEIGHT)}px`
        } else if (!stopped) {
          if (message.status === 'executing') {
            fallback = setTimeout(() => {
              onOutput({ id, status: 'done', error: request.timeoutError, stdout: '' })
              iframe.remove()
              remove()
            }, timeout + 2000)
          }
          if (message.status === 'done') {
            clearTimeout(fallback)
            if (!preview) remove()
          }
          onOutput(message)
        }
      }

      window.addEventListener('message', listener)
      if (preview) {
        previews.get(preview)?.()
        previews.set(preview, () => window.removeEventListener('message', listener))
        iframe.className = 'block w-full rounded-xs border border-gray-200 bg-white'
        iframe.hidden = true
        preview.replaceChildren(iframe)
      } else {
        iframe.style.cssText = hidden
        document.body.append(iframe)
        remove = () => {
          window.removeEventListener('message', listener)
          iframe.remove()
        }
      }
    })()

    return () => {
      stopped = true
      clearTimeout(fallback)
      remove()
    }
  }
}
